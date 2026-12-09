# Backend API Reference

All REST endpoints run under `/api/*` via Next.js App Router, and live audio streaming runs on WebSocket `/ws/live` via `server.ts`.

---

## 1. System Health

### `GET /api/server/control` (admin token required)
Returns server runtime telemetry, storage writability, queue counts, effective browser-assistance state, and background scheduler worker health (running state, interval, last tick, errors, and promotion counters). It does not expose secret values or raw filesystem paths.

### `PUT /api/server/control` (admin token + same-origin required)
Persists scheduler enablement, due-reminder enablement, browser-assistance request, queue limit, and publish-log retention. Environment-level secrets and process restart controls remain outside the web UI.

### `GET /api/health`
Returns server uptime, configured AI provider & social OAuth key counts, current backend scheduler queue metrics, and the API endpoint manifest.

### `POST /api/live/ticket` (admin token + same-origin required)
Issues a cryptographically random, one-time WebSocket ticket for the authenticated creator. The ticket expires after 60 seconds, is not cached, and is consumed when opening `/ws/live`. It is not a replacement for the admin token; clients must keep the admin token in memory and never persist it in URLs or local storage.

### `/ws/live` (WebSocket; valid ticket + allowed Origin required)
Requires a ticket from `POST /api/live/ticket`. Missing, expired, unknown, or replayed tickets receive HTTP 401 before a Gemini Live session is created. Untrusted browser Origins receive HTTP 403. Live connections are capped and payloads are size-limited.

---

## 2. Content Repurposing & Scheduling APIs

### `POST /api/ai/repurpose`
Transforms a single core message into platform-specific variations (`X`, `Instagram`, `LinkedIn`, and all 10 supported platforms).
- **Body**: `{ coreMessage: string, platforms: SocialPlatform[], brandVoice?: string, referenceUrl?: string }`
- **Response**: `{ variants: AdaptedPostVariant[], source: 'gemini' | 'deterministic-fallback' }`

### `POST /api/ai/adapt-schedule`
Legacy-compatible schedule adapter generating structured post variations with optional Google URL Context grounding.
- **Body**: `{ idea: string, platforms: SocialPlatform[], brandVoice?: string, referenceUrl?: string }`

### `POST /api/ai/suggest-hashtags`
Generates categorized hashtag suggestions (`Niche`, `Discovery`, `Brand`) and runs `gemini-decision-1` publish-readiness & CTA checks.
- **Body**: `{ platform: SocialPlatform, title: string, content: string, brandVoice?: string }`

### `GET | POST /api/scheduler/queue`
Reads or synchronizes the multi-platform queue on the backend store (`sync`, `add`, `update`, `remove`).

### `GET | POST /api/scheduler/optimize`
Computes optimal peak-traffic windows across the queue and runs a 4-stage live dispatch readiness audit (`ScheduleOptimizationResult`). Optionally applies optimized slots directly to the backend queue when `applyToQueue: true`.
- **Body**: `{ posts?: ScheduledPost[], platformAuths?: PlatformAuthRecord[], timezone?: string, cadence?: 'prime' | 'balanced' | 'high', startDate?: string, applyToQueue?: boolean }`
- **Response**: `{ optimization: ScheduleOptimizationResult, posts?: ScheduledPost[] }`

### `POST /api/scheduler/publish`
Executes queue dispatch in `live` (OAuth 2.0 HTTP dispatch) or `manual` (creator-confirmed publication) mode against Platform Auth status, approval modes, and daily post caps, recording audit logs (`PublishLogEntry[]`).
- **Body**: `{ mode: 'live' | 'manual', postId?: string, posts?: ScheduledPost[], platformAuths?: PlatformAuthRecord[] }`

### `GET | PUT | POST | DELETE /api/settings`
Reads, updates, or resets persistent server-side `ProjectControlConfig` (workspace name, creator handle, timezone, cadence, collision flags, decision gates, daily cap enforcement, and readiness threshold).

---

## 3. AI Copilot, Engagement, Research & Workflows

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/ai/chat` | `POST` | Strategy Copilot with Google Search, URL Context & Maps grounding |
| `/api/ai/engagement` | `POST` | Classifies incoming Comments & DMs (tone, sentiment, intent, urgency, brand safety) and drafts brand-aligned replies |
| `/api/ai/trends` | `POST` | Real-time platform trend tracking with velocity & sponsor safety checks |
| `/api/ai/match` | `POST` | Brand & sponsor matching analysis |
| `/api/ai/deep-research` | `POST` | Multi-step deep creator market research |
| `/api/local-ai` | `GET` | Lists installed Ollama models and local runtime availability (admin token required) |
| `/api/local-ai` | `POST` | Explicitly pulls a model or runs local-only chat inference (admin token + same-origin required) |
| `/api/local-ai` | `DELETE` | Deletes an installed local model (admin token + same-origin required) |
| `/api/ai/providers` | `POST` | Tests a selected cloud or local provider (admin token + same-origin required) |
| `/api/ai/providers` | `GET` | Lists Gemini Free/Pro + OpenAI/Anthropic/Groq/OpenRouter/Mistral/Ollama availability (`configured: boolean`) |
| `/api/workflows/execute` | `POST` | Executes automated trigger → Decision 1 gate → AI provider → Auth gate pipeline |

---

## 4. Media, Voice & Audio

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/ai/image` | `POST` | Generates campaign visual assets |
| `/api/ai/video` | `POST` | Generates short-form video concepts/assets |
| `/api/ai/analyze-media` | `POST` | Inspects uploaded creator media for pacing & hook quality |
| `/api/ai/tts` | `POST` | Converts voiceover scripts to speech |
| `/api/ai/transcribe` | `POST` | Transcribes audio clips |
| `/api/ai/music` | `POST` | Generates background audio tracks |
| `/ws/live` | `WebSocket` | Real-time Gemini Live audio/transcription with browser Origin validation, payload cap, and concurrent-session limit |

---

## 5. Platform OAuth & Google Workspace

| Endpoint | Method | Purpose |
| :--- | :--- | :--- |
| `/api/auth/platforms` | `GET` | Returns OAuth callback URIs, server credential readiness flags, portal links, and persisted workspace platform policy |
| `/api/auth/platforms` | `PUT` | Saves validated workspace publishing policy; connected states and connector credentials remain server-owned |
| `/api/auth/platforms` | `POST` | Initiates PKCE OAuth 2.0 authorization URL generation or disconnects a platform |
| `/api/auth/platforms/callback` | `GET` | Handles OAuth 2.0 callback state verification and code exchange |
| `/api/auth/platforms/verify` | `POST` | Verifies active platform tokens, scopes, and rate-cap health |
| `/api/workspace/calendar` | `POST` | Syncs scheduled shoots/posts to Google Calendar (Bearer token required) |
| `/api/workspace/gmail` | `POST` | Sends or drafts sponsor briefs via Gmail |
| `/api/workspace/sheets` | `POST` | Reads/writes campaign logs in Google Sheets |
| `/api/workspace/tasks` | `POST` | Creates creator production tasks in Google Tasks |
| `/api/workspace/keep` | `POST` | Syncs creator notes with Google Keep |
| `/api/workspace/forms` | `POST` | Manages brand intake Forms |


### `POST /api/scheduler/notifications`
Checks policy-cleared `Ready` posts using the same tested workspace-timezone and daily-cap policy as the background worker. Queue promotion and audit rows are written atomically. Client polling runs while the Scheduler screen is open.

### `GET /api/scheduler/manual-drafts` (admin token required)
Lists manual drafts awaiting creator action by default. Supports `?state=active|published|skipped|all` and a bounded `?limit=1..250`. Returns sanitized draft records and active/published/skipped counts.

### `POST /api/scheduler/manual-drafts/:id/:action` (admin token + same-origin required)
The action is `opened`, `confirm`, or `skip`. The server checks the current queue state, takes a per-post dispatch lock, rejects repeated terminal actions, and commits the queue update plus audit row in one persistence write. Only `confirm` sets `Published`; `skip` creates a separate `Skipped` audit result. The legacy `POST /api/scheduler/manual` body endpoint remains as a compatibility alias.

### `GET | POST | DELETE /api/scheduler/browser`
Returns the local browser feature status, opens a platform page in the persistent Playwright profile, or closes the browser session. Requires `PULSECRAFT_BROWSER_AUTOMATION_ENABLED=true` for launch. Mutating browser actions are restricted to same-origin localhost requests. It does not fill or submit posts; creator action remains required.


### Server-owned publishing policy

The scheduler and publisher read platform authorization policy from the server-side state store. The browser cannot override queue contents, connection status, daily caps, or connector URLs by including them in a publish request. PUT /api/auth/platforms accepts editable policy fields only; connected states are set by connector flows, and webhook URLs/tokens are excluded from the policy persistence file. These settings are stored alongside queue state in the local JSON file.


### Admin authorization for server mutations

Use the exact `Authorization: Bearer <PULSECRAFT_ADMIN_TOKEN>` scheme for server-owned queue reads and mutations, publishing dispatch, manual confirmation/skip, due-reminder polling, schedule optimization, browser-assistance status/lifecycle, workspace settings reads/writes/reset, platform connection metadata, OAuth URL generation, direct connector credential management, platform verification, and disconnect operations. Mutating browser requests also require a same-origin `Origin` header. The Server Control Center, Scheduler, and Platform Connectors screens share the admin token in app memory; it is never returned by server APIs. Set the token in `.env.local` on the host and do not commit it.


### Live WebSocket security

The live endpoint accepts browser connections only from the configured `APP_URL` or explicitly listed `PULSECRAFT_WS_ALLOWED_ORIGINS`. Request `Host` and forwarded headers are never added to the trusted-origin list. Missing Origin headers are rejected unless `PULSECRAFT_WS_ALLOW_NO_ORIGIN=true` is intentionally enabled for a trusted native client. Payloads are capped at 1 MiB and concurrent sessions default to 4 (`PULSECRAFT_WS_MAX_CONNECTIONS`, bounded to 1–32). Origin validation is a CSRF defense, not account authentication.

### Background scheduler worker

The custom Node.js server starts a 30-second process-local worker. It only promotes due `Ready` posts to `awaiting_creator`, honors workspace timezone, server enablement, platform authorization, and daily posting caps, and persists queue state plus audit rows in one write. It never performs final platform submission or marks posts Published. The worker is disabled by default and requires `PULSECRAFT_SCHEDULER_WORKER_ENABLED=true` on exactly one long-running Node.js instance. Leave it false on replicas; multi-instance hosting requires shared transactional storage and leader coordination before enabling distributed scheduling.


### Custom webhook destination security and receipt contract

Public webhook URLs must use HTTPS on port 443 and resolve only to public IP addresses. PulseCraft rejects localhost, private, loopback, link-local, carrier-NAT, multicast, reserved, and documentation addresses. DNS is revalidated at dispatch and the HTTP request is pinned to the resolved address; redirects are not followed. Requests time out after 10 seconds and are limited to 1 MiB.

A generic HTTP 2xx means only that the webhook accepted a request. To mark a post as Published, the receiver must return an `application/json` response with `{"published":true,"platformPostId":"..."}`. If this receipt is absent or the network result is uncertain, PulseCraft moves the post to creator confirmation and will not blindly retry it. This prevents an accepted-but-unconfirmed webhook from being reported as published or duplicated.

For a trusted local/LAN receiver such as a self-hosted n8n instance, explicitly set `PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK=true` in the server environment. This permits private addresses, HTTP, and non-standard ports; only enable it when the webhook destination is under your control.


### Duplicate-dispatch protection

The self-hosted server takes a per-post in-flight lock before dispatching a batch. A second request for the same post receives HTTP 409 while the first request is in progress. Manual confirm/skip actions share the same lock. After a webhook or official API network timeout, or another uncertain response, the post is moved to creator confirmation and excluded from further automatic/live dispatch until the creator resolves it. Queue state patches are merged into the latest server queue before the state file and audit entries are persisted, so an async platform request does not overwrite unrelated queue edits. The lock is process-local, matching the single-instance JSON-store deployment model.


Webhook result handling is intentionally conservative: HTTP 3xx/4xx responses are recorded as rejected/failed and remain retryable without consuming daily quota. HTTP 5xx responses and 2xx responses without the explicit publication receipt remain in creator verification and are excluded from automatic retry because the receiver may have completed the external side effect. Requests have a 10-second absolute wall-clock deadline and a 64 KiB response limit; exceeding either aborts the request/socket.


### Platform publishing capability metadata

GET `/api/auth/platforms` includes `publishCapability` for every platform (`mode`, `label`, `automated`, `requiresMedia`, and `detail`). These fields describe adapters that are actually implemented; connected OAuth credentials do not imply an automated publish adapter. Only X, LinkedIn, and Threads currently have direct text adapters. Unsupported live dispatches are moved to creator approval so the draft remains actionable.

LinkedIn publication uses the versioned `/rest/posts` endpoint and the `LINKEDIN_API_VERSION` setting (default `202611`); the legacy UGC Posts endpoint is no longer used by the live adapter.
