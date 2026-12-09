# PulseCraft — Influencer AI Agent Studio

**Repository**: [github.com/abdulraheemnohri/Ai-influencer](https://github.com/abdulraheemnohri/Ai-influencer)

**Current development target:** local-first Windows desktop application (Electron + Next.js local runtime). The existing Node.js package/self-hosted mode remains available while desktop packaging is developed; a signed production installer has not yet been released.

A full-stack **Next.js 15 (App Router) + custom Node.js HTTP/WebSocket server (`server.ts`)** creator operations studio built for influencers and social teams across 10 platforms: **Instagram, TikTok, YouTube, X, LinkedIn, Facebook, Threads, Pinterest, Snapchat, and Reddit**.

---

## Distribution & GitHub Packages Releases

PulseCraft is published as a scoped npm package in GitHub Packages: `@abdulraheemnohri/pulsecraft`. Version tags (`vX.Y.Z`) trigger tests, production build, npm package publication, and a matching GitHub source release archive. **Docker/OCI images are not part of the release pipeline.** See [GitHub Packages Release](./docs/GITHUB_PACKAGES_RELEASE.md).

## Documentation Index

| Document | Contents |
| :--- | :--- |
| **[Windows Desktop](./docs/WINDOWS_DESKTOP.md)** | Local Windows desktop runtime, installer build, storage paths, privacy boundaries, and current limitations |
| **[GitHub Packages Release](./docs/GITHUB_PACKAGES_RELEASE.md)** | Version tags, npm package publishing, source archives, persistent storage, and package visibility |
| **[Installation & Self-Hosting](./docs/INSTALLATION_AND_HOSTING.md)** | All package managers (`npm`, `bun`, `pnpm`, `yarn`), Node version managers (`nvm`, `fnm`, `volta`), Windows, macOS, Linux, Android Termux, PM2, `systemd`, Nginx, Caddy, and Cloud Run/Railway/Fly.io |
| **[System Architecture](./docs/ARCHITECTURE.md)** | Next.js 15 + `server.ts` runtime, `/ws/live` WebSocket audio, Peak Traffic Schedule Optimizer & collision/stagger engine, Content Repurposer, Decisions API, and persistence model |
| **[Backend API Reference](./docs/API_REFERENCE.md)** | Complete endpoint specifications for all `/api/ai/*`, `/api/scheduler/*`, `/api/settings`, `/api/auth/platforms*`, `/api/workflows/execute`, `/api/workspace/*`, `/api/health`, and `/ws/live` |
| **[OAuth 2.0 & Secrets Guide](./docs/OAUTH_AND_SECRETS.md)** | Complete checklist of all 27 server environment variables, Callback URIs, PKCE flow, Google Workspace client OAuth, and `Settings -> Secrets` setup |
| **[Manual Publish & Browser Assistance](./docs/MANUAL_PUBLISH_AND_BROWSER_AUTOMATION.md)** | Creator-confirmed publishing, due reminders, local persistence, optional Playwright-assisted browser, and security boundaries |
| **[Platform Publishing Capabilities](./docs/PLATFORM_CAPABILITIES.md)** | Exact automated adapter coverage versus creator-assisted/media-upload platforms |

---

## Core Capabilities

- **Modern Responsive Dashboard & Adaptive Device Shell**: Dedicated overview KPIs, platform breakdown, engagement pulse, and live screen switcher (`Auto` · `Mobile Android 412px` · `Tablet 840px Rail` · `PC 1440px+`), plus Android Material 3 bottom navigation and slide-up menu.
- **Configuration & Project Control Dock**: Slide-over studio dock accessible from the sidebar, tablet rail, desktop dock launcher, and Android menu for workspace identity & guardrails, JSON backup/import, live server sync, visual warning badges on missing OAuth Client IDs/Secrets or AI provider keys, and self-hosted copyable install runbooks.
- **Creator-Controlled Manual Publishing**: Due-time reminders, copy-full-post, native platform opening, explicit publish confirmation, skipped-draft tracking, and optional local Playwright browser assistance. The browser never submits posts automatically.
- **Multi-Platform Content Repurposer & Scheduler**:
  - Converts a single core message into short punchy X/Twitter threads with hashtags, visual-first Instagram descriptions, LinkedIn thought-leadership posts, and native drafts for all 10 platforms, plus direct custom post scheduling.
  - **Peak Traffic Schedule Optimizer & Readiness Audit**: Scores slots against platform peak-traffic curves across timezones and cadences (`Prime`, `Balanced`, `High-Frequency`), audits live Platform Auth policies and daily rate caps, and supports live OAuth dispatch or manual publish confirmation.
  - **Same-Time Same-Platform Collision Flagging & Stagger Engine**: Visually flags any queued posts colliding at the same timestamp (or tighter than minimum platform spacing) and suggests conflict-free staggered peak slots with one-click or batch auto-staggering.
- **Comments & Direct Messages Monitor**: Classifies incoming comments and private DMs for sentiment, tone, intent, urgency, and brand safety, and drafts voice-aligned replies.
- **Workflows & Multi-Provider AI Router**: Chains triggers, Decision 1 readiness/safety gates, Platform Auth gates, and selectable AI providers (Google Gemini Free/Pro, OpenAI, Anthropic, Groq, OpenRouter, Mistral).
- **Research & Match, Visual Studio, Voice & Audio, Workspace Ops**: Live platform trend radar, Google Workspace sync (Calendar, Gmail, Sheets, Tasks, Forms, Keep), media generation/analysis, TTS, Lyria music, and Gemini Live `/ws/live`.

---

## Windows Desktop Build (Development)

The Windows desktop shell runs the existing application locally and stores its runtime files under the current Windows user's PulseCraft application-data directory. Build it on Windows 10/11 x64 with Node.js 24.12+:

```powershell
npm install
npm run desktop:build
```

The installer is generated in `release/desktop/`. This is a development packaging target; do not treat it as a signed production release until the Windows CI artifact, credential protection, SQLite persistence, local-model manager, and hybrid AI router are complete. See [Windows Desktop](./docs/WINDOWS_DESKTOP.md).

## Quick Installation Methods (Choose One)

> Prerequisites: **Node.js 24.12 LTS+** (or **Bun 1.1+**) and **Git**. Copy `.env.example` to `.env.local` and set `GEMINI_API_KEY` and `APP_URL="http://localhost:3000"`.

### 1. npm (Standard Node.js)
```bash
git clone https://github.com/abdulraheemnohri/Ai-influencer.git && cd Ai-influencer
cp .env.example .env.local
npm install
npm run dev
```

### 2. Bun (Fastest — `bun.lock` included)
```bash
git clone https://github.com/abdulraheemnohri/Ai-influencer.git && cd Ai-influencer
cp .env.example .env.local
bun install
bun run dev
```

### 3. pnpm
```bash
git clone https://github.com/abdulraheemnohri/Ai-influencer.git && cd Ai-influencer
cp .env.example .env.local
pnpm install
pnpm dev
```

### 4. Yarn (Classic / Berry)
```bash
git clone https://github.com/abdulraheemnohri/Ai-influencer.git && cd Ai-influencer
cp .env.example .env.local
yarn install
yarn dev
```

For full OS-specific instructions (**Windows 10/11 & WSL2**, **macOS**, **Ubuntu/Debian/Fedora/Arch**, **Android Termux**, **PM2**, **`systemd`**, **Nginx/Caddy**, and **Cloud Hosting**), read **[docs/INSTALLATION_AND_HOSTING.md](./docs/INSTALLATION_AND_HOSTING.md)**.

---

## Production Build & Verification

```bash
npm run build   # or: bun run build / pnpm build / yarn build
npm run lint    # or: bun run lint / pnpm lint / yarn lint
npm run start
```

> **Important:** Always run `server.ts` (`npm run dev` or `npm run start`) rather than `next start` alone so the custom WebSocket upgrade handler at `/ws/live` stays active.

---

## Environment Variables Summary

Never commit `.env.local` or hardcode secrets in client code. In Google AI Studio, add secrets via **Settings → Secrets**. When self-hosting locally, add them in `.env.local`:

- **Core**: `GEMINI_API_KEY`, `APP_URL`
- **External AI Providers (Optional)**: `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`, `MISTRAL_API_KEY`
- **Social Platform OAuth (Optional)**: `INSTAGRAM_CLIENT_ID`, `INSTAGRAM_CLIENT_SECRET`, `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET`, `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET`, `X_CLIENT_ID`, `X_CLIENT_SECRET`, `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET`, `THREADS_APP_ID`, `THREADS_APP_SECRET`, `PINTEREST_APP_ID`, `PINTEREST_APP_SECRET`, `SNAPCHAT_CLIENT_ID`, `SNAPCHAT_CLIENT_SECRET`, `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET`

See **[docs/OAUTH_AND_SECRETS.md](./docs/OAUTH_AND_SECRETS.md)** for portal links and Callback URI rules (`http://localhost:3000/api/auth/platforms/callback`).


## Manual Publishing & Local Data

Scheduled posts, publish logs, and workspace project settings are persisted locally in `data/scheduler-state.json` by default. Set `PULSECRAFT_DATA_FILE` to change the location. OAuth and webhook credentials are deliberately excluded. The self-hosted `server.ts` runtime can run a background due-reminder worker every 30 seconds when `PULSECRAFT_SCHEDULER_WORKER_ENABLED=true` is set on exactly one server instance. Add that line to `.env.local` on the chosen host; `.env.example` keeps the default `false`. It moves eligible Ready posts into creator approval. Queue changes and audit log rows are persisted together. Worker state and error telemetry are visible in Server Control Center. The Scheduler UI still polls for updates and desktop notifications require browser permission. The worker is process-local and explicitly opt-in for a single self-hosted server instance; leave the flag false on replicas. Clustered hosting needs shared storage and leader coordination.

Publish operations also reject concurrent duplicate dispatches per post (HTTP 409 while a dispatch is active). Uncertain API/webhook outcomes are held for creator verification and excluded from retry until resolved. Custom webhooks are SSRF-protected by default: public HTTPS/443 destinations only, public-IP DNS validation and address pinning, no redirects, and an explicit publication receipt is required before a post can be marked Published. Private/LAN webhooks require the deliberate `PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK=true` opt-in.

The live voice WebSocket validates browser origins against `APP_URL` and the explicit `PULSECRAFT_WS_ALLOWED_ORIGINS` list only; request `Host` headers are never trusted. It caps payloads at 1 MiB and limits concurrent sessions. Missing Origin is denied unless `PULSECRAFT_WS_ALLOW_NO_ORIGIN=true` is explicitly enabled.

Optional local browser assistance is disabled by default. Set `PULSECRAFT_BROWSER_AUTOMATION_ENABLED=true`, install Chromium with `npx playwright install chromium`, and run PulseCraft on the same desktop machine. The creator signs in and completes the final post submission.

Run `npm test` for scheduler time, worker policy, WebSocket origin, platform policy, and server-control tests. `npm run smoke` starts the production custom server and verifies health, scheduler promotion/audit persistence, manual-draft authentication/actions, WebSocket denial, and live-ticket authorization. `npm run verify:package` checks the npm tarball allowlist and rejects secrets/runtime data. GitHub Actions runs tests, TypeScript, lint, production build, server smoke, and package-content verification.


### Live voice session authentication

Live voice and transcription sessions require a server admin token. The Voice & Audio panel requests a short-lived, single-use ticket from `POST /api/live/ticket`; the server consumes it during the WebSocket handshake. Tickets expire after 60 seconds and cannot be replayed. Configure the same `PULSECRAFT_ADMIN_TOKEN` used by Server Control Center, enter it in Server Control or Platform Connectors, then start a live session. Origin validation, connection limits, and payload limits still apply.


Webhook result handling is intentionally conservative: HTTP 3xx/4xx responses are recorded as rejected/failed and remain retryable without consuming daily quota. HTTP 5xx responses and 2xx responses without the explicit publication receipt remain in creator verification and are excluded from automatic retry because the receiver may have completed the external side effect. Requests have a 10-second absolute wall-clock deadline and a 64 KiB response limit; exceeding either aborts the request/socket.


**Publishing capability transparency:** Platform cards show whether a verified automated text adapter exists. X, LinkedIn, and Threads have direct text adapters; the other seven platforms use creator-assisted publishing until their platform-specific media or submission adapters are implemented. A live-dispatch request for an unsupported platform is routed into the manual Publishing Center, not reported as Published.


The LinkedIn publishing adapter uses the versioned Posts API and reads `LINKEDIN_API_VERSION` (default `202611`) from the server environment so the API version can be updated without changing application code.
