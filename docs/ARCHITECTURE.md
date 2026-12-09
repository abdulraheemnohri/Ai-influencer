# System Architecture

PulseCraft is a full-stack **Next.js 15 App Router** application fronted by a custom **Node.js HTTP + WebSocket server (`server.ts`)**.

---

## 1. Runtime Topology

```text
Browser / Android Chrome / Tablet / Desktop (1440px+)
   ├── HTTP/HTTPS ──▶ server.ts (Port 3000) ──▶ Next.js 15 App Router
   │                      ├── /api/ai/*          (Gemini + Cloud Providers + Local Ollama Router + Decisions API)\n   │                      ├── /api/local-ai      (Loopback-only Ollama model manager)
   │                      ├── /api/scheduler/*   (Server Queue Store, Peak Optimizer, Live/Manual Publish Engine)
   │                      ├── /api/settings      (Persistent Workspace Config & Guardrails)
   │                      ├── /api/auth/*        (OAuth 2.0 + PKCE + Secret Status Inspector)
   │                      ├── /api/workflows/*   (Multi-Step Automation Pipeline Runner)
   │                      ├── /api/workspace/*   (Google Workspace 1P Integrations)
   │                      ├── /api/live/ticket   (Admin-authorized, one-time WebSocket ticket)\n│                      └── /api/health        (Runtime, Queue, Auth & Key Diagnostics)
   └── WebSocket ───▶ server.ts /ws/live ─────▶ Gemini Live Bidirectional Audio Session
```

---

## 2. Adaptive Multi-Device Shell (`InfluencerStudioApp.tsx`)

- **Screen View Switcher (`Auto` · `Mobile` · `Tablet` · `PC`)**:
  - **Auto**: Responds seamlessly to viewport breakpoints (`<768px` Android mobile shell, `768px–1023px` Tablet 76px navigation rail, `>=1024px` full desktop sidebar).
  - **Mobile (`412px`)**: Framed Android Material 3 bottom bar (`58px` height, 5 slots) + slide-up sheet menu for all 12 studio modules and 10 platforms.
  - **Tablet (`840px`)**: Compact vertical navigation rail + dual-column workspace layout.
  - **PC (`1440px+`)**: Full persistent sidebar + 3-zone top bar + wide multi-column canvas.
- **Configuration & Project Control Dock (`ConfigurationDock.tsx`)**: Collapsible slide-over drawer accessible from the desktop sidebar, tablet rail, desktop dock launcher, and Android menu for workspace settings & guardrails, JSON backup/import, missing OAuth Client ID/Secret & AI Provider warning indicators, and copyable self-hosted installation runbooks.

---

## 3. Scheduler, Peak Optimizer & Collision Engine

### Core Message Repurposing (`lib/content-repurposer.ts` & `/api/ai/repurpose`)
Takes one core message and produces native format variations:
- **X (Twitter)**: Short, punchy numbered tweet threads (`<= 280` chars per part) + 0–1 inline hashtag.
- **Instagram**: Visual-first hooks, carousel/Reel storytelling, and 3–5 niche discovery tags.
- **LinkedIn**: Structured executive thought-leadership framing with line breaks and 3 industry footer tags.
- Plus tailored specs for **TikTok, YouTube, Facebook, Threads, Pinterest, Snapchat, and Reddit** (with deterministic fallback when external AI keys are offline).

### Peak Traffic Optimizer & Readiness Audit (`lib/schedule-engine.ts` & `/api/scheduler/optimize`)
Runs a **4-Stage Pipeline**:
1. **Queue Ordering & Collision Check**: Chronological sort across selected timezone & cadence (`prime`, `balanced`, `high`).
2. **Peak Traffic Slot Scoring**: Evaluates current `scheduledAt` vs platform peak curves (`PEAK_TRAFFIC_PATTERNS`) on a `42–99` scale.
3. **Platform Auth & Rate-Cap Gate**: Checks `PlatformAuthRecord` (`Connected (OAuth)`, `Delegated Workspace`, `Needs App Keys`, `Revoked`), approval policy (`Auto-Queue`, `Require Approval`, `Read-Only Monitor`), and `dailyPostCap`.
4. **Live Dispatch Readiness**: Marks each queued post `Ready for Live Dispatch`, `Awaiting Approval`, `Rate Cap Deferred`, `Blocked by Policy`, or `Already Published`.

### Same-Time Collision Flagging & Staggering (`detectScheduleCollisions` & `autoStaggerScheduleConflicts`)
- Runs reactively on the scheduled queue in `SchedulerPanel.tsx` (controlled by `projectConfig.autoFlagCollisions`).
- **Exact Conflict**: Flags any 2+ active (non-`Published`) posts scheduled on the exact same `platform` and minute (`YYYY-MM-DDTHH:mm`).
- **Tight Spacing**: Flags posts on the same `platform` closer than `PEAK_TRAFFIC_PATTERNS[platform].minSpacingMinutes`.
- **Stagger Suggestions**: Computes a conflict-free `suggestedStaggerAt` slot prioritizing the platform's secondary/primary peak window and minimum spacing buffer, resolvable per post (`Move to ...`) or globally (`Auto-Stagger All Conflicts`).

---

## 4. Persistence & Security Boundaries

- **Client Workspace State**: Saved in `localStorage` (`pulsecraft_*_v1` keys) for campaigns, scheduled queue, comments/DMs, workflows, platform policies, brand voice, default AI provider, and theme.
- **Server Queue & Auth State (`lib/server-store.ts`)**: Mirrors scheduled posts, publish execution logs, OAuth state/PKCE challenges, and connected token metadata in-memory on the backend while enforcing server-side policy gates.
- **Strict Secret Boundary**: All AI keys and OAuth client secrets are read exclusively on the server via `process.env`. Client routes only inspect boolean readiness flags (`configured: true | false`) and never receive secret values.


### Scheduler persistence and notification worker

The queue, publish audit logs, project configuration, and server-owned policy are persisted to a local JSON state file through atomic temporary-file replacement (`lib/scheduler-persistence.ts`). Configure `PULSECRAFT_DATA_FILE` to select its location. OAuth access/refresh tokens and direct connector credentials are deliberately excluded. The custom `server.ts` runtime starts a process-local worker only when `PULSECRAFT_SCHEDULER_WORKER_ENABLED=true` is explicitly set; enable it on exactly one server instance. Once enabled, it checks every 30 seconds, promotes only due `Ready` posts into creator approval, and persists queue changes and audit entries together. It respects the configured workspace timezone, platform policy, daily caps, and server scheduler switches. The Scheduler UI continues to poll for state changes and optionally displays browser notifications.

Worker telemetry is available in the authenticated Server Control Center: running state, interval, last tick, last successful tick, most recent error, and promotion counters. Metrics are process-local and reset after restart. The JSON store and worker are intended for one self-hosted Node.js instance; leave the worker flag false on all additional replicas. Multi-instance deployments require shared transactional storage and leader coordination. The worker never submits content or marks a post Published.

### Creator-assisted browser

The optional Playwright route opens platform URLs using a persistent local Chromium profile. It is disabled by default and only opens the site; it does not automate filling or final submission. Keep the profile outside the repository and run the server on the same desktop machine where the browser UI should appear.

The `/ws/live` endpoint validates the request Origin against the configured `APP_URL` and optional `PULSECRAFT_WS_ALLOWED_ORIGINS`; it never trusts request `Host` or forwarded headers. Missing Origin is denied unless `PULSECRAFT_WS_ALLOW_NO_ORIGIN=true` is explicitly set for a trusted non-browser client. The server caps WebSocket payloads at 1 MiB and concurrent live sessions using `PULSECRAFT_WS_MAX_CONNECTIONS`. Origin checking is a browser CSRF defense, not user authentication; keep the app behind its own access controls.


### Live voice authentication boundary

The browser cannot set custom WebSocket Authorization headers, so it obtains a random 256-bit single-use ticket from `POST /api/live/ticket`. That REST endpoint requires the server admin bearer token and a same-origin request (or an explicitly enabled no-Origin native client). Tickets expire after 60 seconds, are held in process memory, and are synchronously consumed exactly once during `/ws/live` upgrade. An Origin allowlist by itself is not treated as authentication. On client disconnect while Gemini is still connecting, the upstream session is closed after establishment to avoid orphaned billable sessions.


## Local AI and Hybrid Provider Routing

The provider router supports optional Ollama inference at the fixed loopback endpoint `http://127.0.0.1:11434`. The Local AI panel lists installed models, starts explicit pulls, deletes selected models, and tests local inference. Workflow definitions may select `ollama-local` as their provider when the runtime and a model are available. Local requests are sent only to the local Ollama service; there is no silent cloud fallback. Online providers remain Bring-Your-Own-Key integrations. This is provider selection, not yet a task-policy engine that automatically chooses a model based on privacy, cost, or device capability.
