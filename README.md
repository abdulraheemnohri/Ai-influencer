# PulseCraft — Influencer AI Agent Studio

A full-stack Next.js 15 + custom Node.js WebSocket (`server.ts`) AI studio for social media creators across 10 platforms (**Instagram, TikTok, YouTube, X, LinkedIn, Facebook, Threads, Pinterest, Snapchat, and Reddit**).

## Features
- **Strategy Copilot**: Multi-turn creator strategist with Google Search, URL Context, and Google Maps grounding.
- **Comments & Direct Messages Monitor**: Monitors incoming comments and private DMs, classifies tone, sentiment, intent, urgency, and brand safety, and drafts voice-aligned replies.
- **Multi-Platform Scheduler**: Adapts one core idea into native formats for all 10 platforms with AI hashtag suggestions and Gemini Decision 1 readiness checks.
- **Creator Workflows & Multi-AI Providers**: Chains triggers, platform authorization gates, Decision 1 safety gates, and selectable AI providers (Google Gemini Free/Pro, Groq, OpenRouter, OpenAI, Anthropic, Mistral).
- **Visual Studio, Voice & Audio**: Image/video generation & inspection, Gemini Live bidirectional audio/transcription via `/ws/live`, text-to-speech, and Lyria music.
- **Platform Auth & Settings**: Per-platform OAuth 2.0 secrets readiness, granular scopes, role owners, approval policies, automation caps, and an adaptive UI for Android mobile, tablet, desktop, and ultrawide monitors.

---

## Prerequisites (All Operating Systems)

Before self-hosting locally, install:
1. **Node.js 20 LTS or newer** (Node 20.x or 22.x recommended)
2. **npm 10+** (bundled with Node.js)
3. **Git**
4. A **Gemini API Key** from [Google AI Studio](https://aistudio.google.com/apikey)

Verify your installation:
```bash
node -v
npm -v
git --version
```

---

## Environment Configuration (`.env.local`)

Copy `.env.example` to `.env.local` in the project root and set at least `GEMINI_API_KEY` and `APP_URL`:

```env
# Required for Gemini AI features
GEMINI_API_KEY="your_gemini_api_key_here"

# Local self-hosted URL (used for OAuth callbacks & links)
APP_URL="http://localhost:3000"

# Optional External AI Providers
OPENAI_API_KEY=""
ANTHROPIC_API_KEY=""
GROQ_API_KEY=""
OPENROUTER_API_KEY=""
MISTRAL_API_KEY=""

# Optional Third-Party Social Platform OAuth Credentials
# Register http://localhost:3000/api/auth/platforms/callback in each developer portal
INSTAGRAM_CLIENT_ID=""
INSTAGRAM_CLIENT_SECRET=""
TIKTOK_CLIENT_KEY=""
TIKTOK_CLIENT_SECRET=""
YOUTUBE_CLIENT_ID=""
YOUTUBE_CLIENT_SECRET=""
X_CLIENT_ID=""
X_CLIENT_SECRET=""
LINKEDIN_CLIENT_ID=""
LINKEDIN_CLIENT_SECRET=""
FACEBOOK_APP_ID=""
FACEBOOK_APP_SECRET=""
THREADS_APP_ID=""
THREADS_APP_SECRET=""
PINTEREST_APP_ID=""
PINTEREST_APP_SECRET=""
SNAPCHAT_CLIENT_ID=""
SNAPCHAT_CLIENT_SECRET=""
REDDIT_CLIENT_ID=""
REDDIT_CLIENT_SECRET=""
```

> **Note:** Never commit `.env.local` to version control. Check live secret readiness any time inside the app under **Settings** or **Platform Auth**.

---

## Self-Hosting Guides by Operating System

### 1. Windows 10 / Windows 11 (PowerShell)

#### Step A: Install Node.js & Git
Open **PowerShell** (or Windows Terminal) and run:
```powershell
winget install OpenJS.NodeJS.LTS
winget install Git.Git
```
Restart PowerShell so `node` and `npm` are available in `PATH`.

#### Step B: Clone, Configure & Start
```powershell
git clone <your-repo-url> pulsecraft-studio
cd pulsecraft-studio

Copy-Item .env.example .env.local
notepad .env.local
```
Set `GEMINI_API_KEY` and `APP_URL="http://localhost:3000"`, save, and close Notepad.

Install dependencies and run:
```powershell
npm install

# Development mode (with custom server.ts & WebSocket /ws/live)
npm run dev
```

#### Production Mode on Windows
```powershell
npm run build
$env:NODE_ENV="production"
npx tsx server.ts
```
Open `http://localhost:3000` in your browser.

*(Optional)* Allow LAN access through Windows Firewall on port `3000`:
```powershell
New-NetFirewallRule -DisplayName "PulseCraft Port 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
```

#### Windows WSL2 (Ubuntu) Alternative
Inside **Ubuntu on WSL2**, follow the **Ubuntu / Debian** instructions below. Services bound to `0.0.0.0:3000` inside WSL2 are reachable at `http://localhost:3000` on Windows.

---

### 2. macOS (Apple Silicon M1–M4 & Intel)

#### Step A: Install Homebrew, Node.js & Git
Open **Terminal** and run:
```bash
# Install Homebrew if not installed
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

brew install node@20 git
```

#### Step B: Clone, Configure & Start
```bash
git clone <your-repo-url> pulsecraft-studio
cd pulsecraft-studio

cp .env.example .env.local
nano .env.local
```
Set `GEMINI_API_KEY` and `APP_URL="http://localhost:3000"`, then press `Ctrl+O`, `Enter`, `Ctrl+X`.

```bash
npm install

# Development server
npm run dev
```

#### Production Mode on macOS
```bash
npm run build
NODE_ENV=production npx tsx server.ts
```
Open `http://localhost:3000`.

*(Optional)* Keep running in the background with `pm2`:
```bash
npm install -g pm2
pm2 start "npx tsx server.ts" --name pulsecraft --env production
pm2 save
```

---

### 3. Linux (Ubuntu / Debian, Fedora / RHEL, Arch Linux)

#### Step A: Install Node.js 20+ & Git

**Ubuntu / Debian:**
```bash
sudo apt update && sudo apt install -y curl git build-essential
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

**Fedora / RHEL / Rocky Linux:**
```bash
sudo dnf install -y nodejs git
```

**Arch Linux:**
```bash
sudo pacman -S --needed nodejs npm git
```

#### Step B: Clone, Configure & Start
```bash
git clone <your-repo-url> pulsecraft-studio
cd pulsecraft-studio

cp .env.example .env.local
nano .env.local
```
Set `GEMINI_API_KEY` and `APP_URL="http://localhost:3000"`.

```bash
npm install
npm run build
NODE_ENV=production npx tsx server.ts
```

#### Optional: Run as a `systemd` Service on Linux
Create `/etc/systemd/system/pulsecraft.service`:
```ini
[Unit]
Description=PulseCraft Influencer AI Studio
After=network.target

[Service]
Type=simple
User=YOUR_LINUX_USER
WorkingDirectory=/home/YOUR_LINUX_USER/pulsecraft-studio
Environment=NODE_ENV=production
Environment=PORT=3000
EnvironmentFile=/home/YOUR_LINUX_USER/pulsecraft-studio/.env.local
ExecStart=/usr/bin/npx tsx server.ts
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```
Enable and start:
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now pulsecraft
sudo systemctl status pulsecraft
```

#### Optional: Nginx Reverse Proxy (with WebSocket `/ws/live` support)
```nginx
server {
    listen 80;
    server_name pulsecraft.local;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

---

### 4. Android Local Self-Hosting (Termux)

You can run PulseCraft directly on an Android phone or tablet using **Termux** (install from F-Droid or GitHub Releases, not the outdated Play Store build):

```bash
pkg update && pkg upgrade -y
pkg install -y nodejs-lts git

git clone <your-repo-url> pulsecraft-studio
cd pulsecraft-studio

cp .env.example .env.local
nano .env.local
# Add GEMINI_API_KEY and APP_URL="http://localhost:3000"

npm install
npm run dev
```
Open Chrome on Android and visit `http://localhost:3000` (the UI automatically activates the Android bottom navigation bar and slide-up menu).

---

### 5. Docker (Cross-Platform: Windows, macOS, Linux)

Create a `Dockerfile` in the project root:
```dockerfile
FROM node:20-alpine AS base
WORKDIR /app

COPY package.json package-lock.json* bun.lock* ./
RUN npm install

COPY . .
RUN npm run build

EXPOSE 3000
ENV NODE_ENV=production
ENV PORT=3000

CMD ["npx", "tsx", "server.ts"]
```

Build and run with your `.env.local` file:
```bash
docker build -t pulsecraft-studio .
docker run -d \
  --name pulsecraft \
  -p 3000:3000 \
  --env-file .env.local \
  --restart unless-stopped \
  pulsecraft-studio
```

Or with `docker-compose.yml`:
```yaml
services:
  pulsecraft:
    build: .
    ports:
      - "3000:3000"
    env_file:
      - .env.local
    restart: unless-stopped
```
Start with:
```bash
docker compose up -d --build
```

---

## Social Platform OAuth Setup on Localhost

When self-hosting locally, register this exact Callback URI inside each platform's developer app settings:
```text
http://localhost:3000/api/auth/platforms/callback
```
> Note: Some platforms (such as Meta/Instagram/Threads or TikTok) require HTTPS redirect URIs in production. For those platforms during local testing, expose your local port `3000` over HTTPS using `cloudflared tunnel --url http://localhost:3000` or `ngrok http 3000`, update `APP_URL` in `.env.local` to the HTTPS tunnel URL, and restart the server.

---

## Troubleshooting

- **Port `3000` already in use**:
  - Windows: `netstat -ano | findstr :3000` then `taskkill /PID <PID> /F`
  - macOS/Linux: `lsof -i :3000` then `kill -9 <PID>`
  - Or run on another port: `PORT=3005 npm run dev` (and update `APP_URL="http://localhost:3005"`).
- **`GEMINI_API_KEY is not configured`**: Ensure `.env.local` is in the project root (next to `package.json`) and restart the server so environment variables reload.
- **Voice & Audio Live WebSocket fails**: Confirm you are running via `npm run dev` (or `npx tsx server.ts`) rather than `next start` alone, because custom `server.ts` handles the `/ws/live` WebSocket upgrade.
