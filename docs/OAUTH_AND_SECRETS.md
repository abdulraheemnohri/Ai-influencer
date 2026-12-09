# OAuth 2.0 & Environment Secrets Guide

PulseCraft follows a strict server-side secret boundary: **API keys and OAuth client secrets never leave the server or appear in browser inputs.**

---

## 1. Where to Add Secrets

- **In Google AI Studio**: Open **Settings → Secrets** (*"Enter your environment variable to continue"*), add any variable name below, and save.
- **When Self-Hosting Locally**: Copy `.env.example` to `.env.local` in the project root, set your values, and restart `server.ts`.

---

## 2. Core & External AI Variables

| Variable | Required? | Purpose |
| :--- | :--- | :--- |
| `PULSECRAFT_ADMIN_TOKEN` | **Required for Server Control** | Authenticates local and remote Server Control Center and platform-policy writes. Generate with `openssl rand -hex 32`; never commit it. |
| `GEMINI_API_KEY` | **Required** | Powers Gemini Strategy Copilot, Hashtag AI, Decisions API, Engagement Monitor, Trends, Media & Live Audio |
| `APP_URL` | Recommended | Base URL used for OAuth callbacks (e.g., `http://localhost:3000` locally or your HTTPS domain in production) |
| `OPENAI_API_KEY` | Optional | Enables OpenAI models in AI Providers & Workflows |
| `ANTHROPIC_API_KEY` | Optional | Enables Claude models in AI Providers & Workflows |
| `GROQ_API_KEY` | Optional | Enables Groq ultra-fast inference in AI Providers & Workflows |
| `OPENROUTER_API_KEY` | Optional | Enables OpenRouter multi-model routing |
| `MISTRAL_API_KEY` | Optional | Enables Mistral models in AI Providers & Workflows |

---

## 3. Social Platform OAuth 2.0 Credentials

Register this exact **Redirect / Callback URI** inside each developer portal:

- **Local Development**: `http://localhost:3000/api/auth/platforms/callback`
- **Production / AI Studio**: `https://<YOUR_DOMAIN>/api/auth/platforms/callback`

| Platform | Environment Variable Pair | Notes |
| :--- | :--- | :--- |
| **Instagram** | `INSTAGRAM_CLIENT_ID`, `INSTAGRAM_CLIENT_SECRET` | Meta Developer App (HTTPS redirect required by Meta — use `cloudflared` or `ngrok` for local OAuth testing) |
| **TikTok** | `TIKTOK_CLIENT_KEY`, `TIKTOK_CLIENT_SECRET` | TikTok for Developers Login Kit + Content Posting API |
| **YouTube** | `YOUTUBE_CLIENT_ID`, `YOUTUBE_CLIENT_SECRET` | Google Cloud Console OAuth 2.0 Web Client (`youtube.upload`, `youtube.force-ssl`) |
| **X (Twitter)** | `X_CLIENT_ID`, `X_CLIENT_SECRET` | X Developer Portal OAuth 2.0 PKCE (`tweet.read`, `tweet.write`, `offline.access`) |
| **LinkedIn** | `LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET` | LinkedIn Developer App (`openid`, `profile`, `w_member_social`) |
| **Facebook** | `FACEBOOK_APP_ID`, `FACEBOOK_APP_SECRET` | Meta Developer App (`pages_manage_posts`, `pages_read_engagement`) |
| **Threads** | `THREADS_APP_ID`, `THREADS_APP_SECRET` | Meta Threads API (`threads_basic`, `threads_content_publish`) |
| **Pinterest** | `PINTEREST_APP_ID`, `PINTEREST_APP_SECRET` | Pinterest Developers (`boards:read`, `pins:write`) |
| **Snapchat** | `SNAPCHAT_CLIENT_ID`, `SNAPCHAT_CLIENT_SECRET` | Snap Kit Developer Portal |
| **Reddit** | `REDDIT_CLIENT_ID`, `REDDIT_CLIENT_SECRET` | Reddit App Preferences (`web app`, `identity`, `read`, `submit`) |

---

## 4. Google Workspace 1P OAuth (Client-Side)

Google Workspace actions (Calendar, Gmail, Sheets, Tasks, Keep, Forms) obtain short-lived browser OAuth tokens via Google Identity Services and send them to `/api/workspace/*` in `Authorization: Bearer <token>` headers without storing Google Workspace client secrets on the server.

---

## 5. Security Safeguards

1. OAuth flows generate cryptographically random `state` and PKCE `code_verifier` tokens bound on the server.
2. Live readiness checks (`/api/auth/platforms`, `/api/ai/providers`, `/api/health`) return boolean configuration flags only—never secret strings—and trigger missing Client ID / Secret warning badges in the `ConfigurationDock` and `Settings` view.
3. Live OAuth dispatch (`/api/scheduler/publish`, `mode: 'live'`) requires a verified server OAuth token and enforces `PlatformAuthRecord` policy (`allowWorkflowPublish`, `approvalMode`, and `dailyPostCap`); posts published directly in native apps can be recorded via `mode: 'manual'`.


## LinkedIn API version

The LinkedIn text publishing adapter uses the versioned `/rest/posts` endpoint rather than the legacy UGC Posts API. `LINKEDIN_API_VERSION` controls its `Linkedin-Version` request header (default `202611`). When upgrading this value, verify the version is active in LinkedIn's API migration schedule and run the LinkedIn publishing contract tests.
