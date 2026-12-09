# PulseCraft — Influencer AI Agent Studio

**Repository**: [github.com/abdulraheemnohri/Ai-influencer](https://github.com/abdulraheemnohri/Ai-influencer)

A full-stack **Next.js 15 (App Router) + custom Node.js HTTP/WebSocket server (`server.ts`)** creator operations studio built for influencers and social teams across 10 platforms: **Instagram, TikTok, YouTube, X, LinkedIn, Facebook, Threads, Pinterest, Snapchat, and Reddit**.

---

## Documentation Index

| Document | Contents |
| :--- | :--- |
| **[Installation & Self-Hosting](./docs/INSTALLATION_AND_HOSTING.md)** | Package managers, Windows, macOS, Linux, Android Termux, Docker, PM2, systemd, reverse proxies, and hosting |
| **[System Architecture](./docs/ARCHITECTURE.md)** | Next.js + `server.ts`, WebSocket audio, scheduler, Content Repurposer, Decisions API, and persistence |
| **[Backend API Reference](./docs/API_REFERENCE.md)** | API endpoint contracts for AI, scheduler, settings, OAuth, workflows, workspace, health, and WebSocket |
| **[OAuth 2.0 & Secrets Guide](./docs/OAUTH_AND_SECRETS.md)** | Server environment variables, callback URIs, PKCE, and secret configuration |
| **[Manual Publish & Browser Automation](./docs/MANUAL_PUBLISH_AND_BROWSER_AUTOMATION.md)** | Creator-confirmed manual publishing lifecycle, copy/open actions, optional Playwright architecture, security boundaries, and implementation acceptance criteria |

---

## Core Capabilities

- **Modern Responsive Dashboard & Adaptive Device Shell**: Dedicated overview KPIs, platform breakdown, engagement pulse, and live screen switcher (`Auto` · `Mobile Android 412px` · `Tablet 840px Rail` · `PC 1440px+`), plus Android Material 3 bottom navigation and slide-up menu.
- **Configuration & Project Control Dock**: Workspace identity & guardrails, JSON backup/import, live server sync, credential readiness indicators, and self-hosted install runbooks.
- **Multi-Platform Content Repurposer & Scheduler**:
  - Converts a single core message into native drafts for all 10 platforms.
  - **Peak Traffic Schedule Optimizer & Readiness Audit**: Scores slots against platform peak-traffic curves, audits platform authorization and daily rate caps, and supports live OAuth dispatch or manual publish confirmation.
  - **Collision Flagging & Stagger Engine**: Detects same-platform scheduling collisions and suggests safer staggered slots.
  - **Publishing Center roadmap**: Separates awaiting-manual-publish drafts from confirmed published posts. See the publishing workflow guide for creator confirmation, copy/open actions, and optional browser-assisted publishing.
- **Comments & Direct Messages Monitor**: Classifies incoming comments and DMs and drafts voice-aligned replies.
- **Workflows & Multi-Provider AI Router**: Chains triggers, readiness/safety gates, platform authorization, and selectable AI providers.
- **Research, Visual Studio, Voice & Audio, Workspace Ops**: Trend research, media generation/analysis, TTS, music, Gemini Live, and Google Workspace integrations.

---

## Quick Installation

> Prerequisites: **Node.js 20 LTS+** (or **Bun 1.1+**) and **Git**. Copy `.env.example` to `.env.local` and configure the required server-side secrets.

### npm
```bash
git clone https://github.com/abdulraheemnohri/Ai-influencer.git
cd Ai-influencer
cp .env.example .env.local
npm install
npm run dev
```

### Bun
```bash
git clone https://github.com/abdulraheemnohri/Ai-influencer.git
cd Ai-influencer
cp .env.example .env.local
bun install
bun run dev
```

For complete OS-specific instructions, see **[docs/INSTALLATION_AND_HOSTING.md](./docs/INSTALLATION_AND_HOSTING.md)**.

---

## Production Build & Verification

```bash
npm run build
npm run lint
NODE_ENV=production npx tsx server.ts
```

> **Important:** Run `server.ts` rather than `next start` alone so the custom WebSocket upgrade handler at `/ws/live` remains active.

---

## Security

Never commit `.env.local`, social access tokens, browser profiles, cookies, or credentials. AI and OAuth secrets remain server-side. Browser-assisted publishing is an optional, self-hosted feature and must remain disabled unless explicitly configured; it must never bypass MFA, CAPTCHA, platform rate limits, or account safety controls.


### Manual publishing and local browser assistance

The Scheduler now supports due-draft reminders, creator confirmation, and optional Playwright-assisted opening of platform pages. Enable browser assistance only on a trusted self-hosted desktop by setting `PULSECRAFT_BROWSER_AUTOMATION_ENABLED=true` and installing Chromium with `npx playwright install chromium`. The creator still reviews and submits each post. Queue and audit-log data persist locally in `data/scheduler-state.json` by default; configure `PULSECRAFT_DATA_FILE` for another path. OAuth and webhook secrets are not written to that file.
