# Installation & Self-Hosting Guide

Complete guide to installing, configuring, and self-hosting **PulseCraft — Influencer AI Agent Studio** across major package managers, Node version managers, operating systems, process supervisors, and long-running Node.js hosts.

---

## 1. System Prerequisites

- **Runtime**: Node.js `24.12+` (LTS). Bun may be used as a package manager, but Node.js remains the production runtime.
- **Git**: `2.30+`
- **Gemini API Key**: Optional if you use local Ollama; required for Gemini-powered features — create one at [Google AI Studio](https://aistudio.google.com/apikey)\n- **Ollama (optional)**: Install the local Ollama runtime from [ollama.com/download](https://ollama.com/download) and keep its local service running on `127.0.0.1:11434` to use offline-capable local models
- **Port**: `3000` available (`PORT` env var overrides default `3000`)

---

## 2. Node Version Managers (Optional, Recommended)

### `nvm` (macOS / Linux / WSL2)
```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
nvm install 24.12.0
nvm use 24.12.0
```

### `fnm` (Fast Node Manager — Windows / macOS / Linux)
```bash
# macOS / Linux
curl -fsSL https://fnm.vercel.app/install | bash
fnm install 24.12.0 && fnm use 24.12.0

# Windows (PowerShell)
winget install Schniz.fnm
fnm install 24.12.0; fnm use 24.12.0
```

### `volta` (Cross-Platform Deterministic Toolchain)
```bash
curl https://get.volta.sh | bash
volta install node@24.12.0 npm@10
```

---

## 3. Package Manager Installation Methods

Clone the repository and copy `.env.example` to `.env.local` first:
```bash
git clone https://github.com/abdulraheemnohri/Ai-influencer.git
cd Ai-influencer
cp .env.example .env.local
```

### Method A: `npm` (Default Node.js Package Manager)
```bash
npm install
npm run dev          # Development server + WebSocket /ws/live on port 3000
npm run lint         # ESLint verification
npm run build        # Production Next.js build
npm run start        # Cross-platform production custom server + background scheduler
```

### Method B: `bun` (`bun.lock` Included in Repo)
```bash
# Install Bun if needed: curl -fsSL https://bun.sh/install | bash
bun install
bun run dev          # Runs tsx server.ts on port 3000
bun run lint
bun run build
npm run start
```

### Method C: `pnpm`
```bash
corepack enable
corepack prepare pnpm@latest --activate
pnpm install
pnpm dev
pnpm lint
pnpm build
pnpm start
```

### Method D: `yarn`
```bash
corepack enable
yarn install
yarn dev
yarn lint
yarn build
yarn start
```

---

## 4. Operating System Guides

### Windows 10 / Windows 11 (PowerShell)
```powershell
winget install OpenJS.NodeJS.LTS
winget install Git.Git
git clone https://github.com/abdulraheemnohri/Ai-influencer.git
cd Ai-influencer
Copy-Item .env.example .env.local
notepad .env.local

npm install
npm run dev
```

Production run on Windows PowerShell:
```powershell
npm run build
npm run start
```

Optional LAN firewall allowance:
```powershell
New-NetFirewallRule -DisplayName "PulseCraft Port 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow
```

### Windows WSL2 (Ubuntu)
1. Install WSL2: `wsl --install -d Ubuntu`
2. Inside the Ubuntu shell, install Node.js 24 and run the Ubuntu instructions below.
3. Visit `http://localhost:3000` in your Windows browser (WSL2 forwards localhost automatically).

### macOS (Apple Silicon M1–M4 & Intel)
```bash
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
brew install node@24 git

git clone https://github.com/abdulraheemnohri/Ai-influencer.git
cd Ai-influencer
cp .env.example .env.local
nano .env.local

npm install
npm run build
npm run start
```

### Linux (Ubuntu / Debian, Fedora / RHEL, Arch Linux)

**Ubuntu / Debian:**
```bash
sudo apt update && sudo apt install -y curl git build-essential
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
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

Then clone, configure `.env.local`, build, and launch:
```bash
git clone https://github.com/abdulraheemnohri/Ai-influencer.git
cd Ai-influencer
cp .env.example .env.local
nano .env.local
npm install && npm run build
npm run start
```

### Android Local Self-Hosting (Termux)
Install **Termux** from F-Droid or GitHub Releases (not Google Play):
```bash
pkg update && pkg upgrade -y
pkg install -y nodejs-lts git
node --version  # Must be v24.12.0 or newer
git clone https://github.com/abdulraheemnohri/Ai-influencer.git
cd Ai-influencer
cp .env.example .env.local
nano .env.local
npm install
npm run dev
```
Open Android Chrome at `http://localhost:3000`. The Android Material 3 bottom navigation bar and slide-up menu activate automatically.

---

## 5. GitHub Packages (npm) Distribution

PulseCraft releases are published as the scoped npm package `@abdulraheemnohri/pulsecraft` in GitHub Packages. Docker/OCI images and GHCR publishing are not part of the project release.

For source-based installation, clone the repository and use the npm commands in Section 3. For package distribution, configure the owner scope:

```ini
@abdulraheemnohri:registry=https://npm.pkg.github.com
```

Authenticate using a GitHub token with package read permission, then install:

```bash
npm login --scope=@abdulraheemnohri --registry=https://npm.pkg.github.com
npm install @abdulraheemnohri/pulsecraft
```

The package is the application source distribution, not a hosted service. It still needs Node.js 24.12+, environment configuration, a production build, and a long-running Node.js process. A GitHub Release source archive is also attached to each tagged release. See [GitHub Packages Release](./GITHUB_PACKAGES_RELEASE.md).

## 6. Persistent Storage & Runtime Requirements

- Add `PULSECRAFT_SCHEDULER_WORKER_ENABLED=true` to `.env.local` only on the single long-running Node.js instance that should process due reminders. Leave it `false` on all other replicas; the sample default is disabled.
- Keep `PULSECRAFT_DATA_FILE` on writable persistent storage. The default is `data/scheduler-state.json` under the application directory.
- Keep `.env.local`, OAuth credentials, provider keys, browser profiles, and data files outside public web assets and exclude them from source control.
- Multi-instance or serverless deployments are not supported by the built-in JSON store/worker. A shared transactional database and leader coordination are required before running multiple replicas.
- Back up the data file regularly. OAuth access/refresh tokens and connector secrets are intentionally not included in the JSON state file and must be reconnected after a process restart.

## 7. Production Process Managers & Reverse Proxies

### PM2 (macOS / Linux / Windows)
```bash
npm install -g pm2
npm run build
pm2 start npm --name pulsecraft -- start
pm2 save
pm2 startup
```

### `systemd` Unit (Linux)
`/etc/systemd/system/pulsecraft.service`:
```ini
[Unit]
Description=PulseCraft Influencer AI Studio
After=network.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu/Ai-influencer
Environment=NODE_ENV=production
Environment=PORT=3000
EnvironmentFile=/home/ubuntu/Ai-influencer/.env.local
ExecStart=/usr/bin/npm run start
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
```
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now pulsecraft
sudo systemctl status pulsecraft
```

### Nginx Reverse Proxy (with WebSocket `/ws/live` Upgrade)
```nginx
server {
    listen 80;
    server_name studio.yourdomain.com;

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

### Caddy Reverse Proxy (Automatic HTTPS + WebSockets)
```caddyfile
studio.yourdomain.com {
    reverse_proxy 127.0.0.1:3000
}
```

---

## 8. Cloud Hosting Notes (Cloud Run, Railway, Fly.io)

1. Set **Build Command**: `npm install && npm run build`
2. Set **Start Command**: `npm run start`
3. Expose port `3000` (or bind `process.env.PORT` automatically supported by `server.ts`).
4. Configure environment variables (`GEMINI_API_KEY`, `APP_URL=https://your-production-domain`, plus desired OAuth/AI secrets) in the platform's secret manager.
5. Mount persistent writable storage for `PULSECRAFT_DATA_FILE` and configure a single long-lived instance. Do not use serverless functions for the built-in background scheduler.\n6. Verify runtime health via `GET /api/health`.


### Custom webhook safety

By default, direct webhook connectors accept HTTPS on port 443 only and reject DNS results pointing at private, loopback, link-local, carrier-NAT, multicast, reserved, or documentation networks. Dispatch uses a pinned resolved address and never follows redirects. A webhook must return JSON `{"published":true,"platformPostId":"..."}` to establish a Published outcome; generic 2xx responses and uncertain network results go to creator confirmation without automatic retry.

Set `PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK=true` only when connecting to a trusted private/LAN webhook. This permits RFC1918/loopback/ULA/CGNAT destinations and allows HTTP or custom ports only for those private targets; public destinations must still use HTTPS port 443. Link-local, cloud-metadata, multicast, unspecified, and reserved addresses remain blocked.


### Live voice security

Set `PULSECRAFT_ADMIN_TOKEN` to a long random secret. Enter it through Server Control or Platform Connectors before starting live voice/transcription. The UI obtains a 60-second single-use ticket for each session; do not pass the admin token in the WebSocket URL. Native clients without an Origin header may request a ticket only when `PULSECRAFT_WS_ALLOW_NO_ORIGIN=true`, and must still send the admin bearer token.
