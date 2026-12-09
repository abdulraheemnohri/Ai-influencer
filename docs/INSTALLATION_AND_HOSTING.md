# Installation & Self-Hosting Guide

Complete guide to installing, configuring, and self-hosting **PulseCraft — Influencer AI Agent Studio** across every major package manager, Node version manager, operating system, process supervisor, container runtime, and cloud provider.

---

## 1. System Prerequisites

- **Runtime**: Node.js `24.12+` (LTS) (or **Bun `1.1+`**)
- **Git**: `2.30+`
- **Gemini API Key**: Required for AI features — create one at [Google AI Studio](https://aistudio.google.com/apikey)
- **Port**: `3000` available (`PORT` env var overrides default `3000`)

---

## 2. Node Version Managers (Optional, Recommended)

### `nvm` (macOS / Linux / WSL2)
```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
nvm install 22
nvm use 22
```

### `fnm` (Fast Node Manager — Windows / macOS / Linux)
```bash
# macOS / Linux
curl -fsSL https://fnm.vercel.app/install | bash
fnm install 22 && fnm use 22

# Windows (PowerShell)
winget install Schniz.fnm
fnm install 22; fnm use 22
```

### `volta` (Cross-Platform Deterministic Toolchain)
```bash
curl https://get.volta.sh | bash
volta install node@22 npm@10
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
npm run start        # Production custom server (NODE_ENV=production node server.ts)
```

### Method B: `bun` (`bun.lock` Included in Repo)
```bash
# Install Bun if needed: curl -fsSL https://bun.sh/install | bash
bun install
bun run dev          # Runs tsx server.ts on port 3000
bun run lint
bun run build
NODE_ENV=production bunx tsx server.ts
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
$env:NODE_ENV="production"
npx tsx server.ts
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
brew install node@22 git

git clone https://github.com/abdulraheemnohri/Ai-influencer.git
cd Ai-influencer
cp .env.example .env.local
nano .env.local

npm install
npm run build
NODE_ENV=production npx tsx server.ts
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
NODE_ENV=production npx tsx server.ts
```

### Android Local Self-Hosting (Termux)
Install **Termux** from F-Droid or GitHub Releases (not Google Play):
```bash
pkg update && pkg upgrade -y
pkg install -y nodejs-lts git
git clone https://github.com/abdulraheemnohri/Ai-influencer.git
cd Ai-influencer
cp .env.example .env.local
nano .env.local
npm install
npm run dev
```
Open Android Chrome at `http://localhost:3000`. The Android Material 3 bottom navigation bar and slide-up menu activate automatically.

---

## 5. Containerized Deployment (Docker & Docker Compose)

Create `Dockerfile` in the project root:
```dockerfile
FROM node:22-alpine AS base
WORKDIR /app

COPY package.json package-lock.json* bun.lock* ./
RUN npm install --no-audit --no-fund

COPY . .
RUN npm run build

EXPOSE 3000
ENV NODE_ENV=production
ENV PORT=3000

CMD ["npx", "tsx", "server.ts"]
```

Create `docker-compose.yml`:
```yaml
services:
  pulsecraft:
    build: .
    container_name: pulsecraft-studio
    ports:
      - "3000:3000"
    env_file:
      - .env.local
    restart: unless-stopped
```

Run:
```bash
docker compose up -d --build
docker compose logs -f
```

---

## 6. GitHub Packages Container Image\n\nFor the maintained multi-architecture image, use `ghcr.io/abdulraheemnohri/pulsecraft`. Copy `.env.example` to `.env.local`, configure your provider credentials locally, then run:\n\n```bash\ndocker login ghcr.io\ndocker compose -f docker-compose.ghcr.yml pull\ndocker compose -f docker-compose.ghcr.yml up -d\n```\n\nThe Compose file mounts a named volume at `/app/data` so queue, settings, and publish logs survive container replacement. Never bake `.env.local`, OAuth tokens, or browser profiles into the image.\n\n## 7. Production Process Managers & Reverse Proxies

### PM2 (macOS / Linux / Windows)
```bash
npm install -g pm2
npm run build
pm2 start "npx tsx server.ts" --name pulsecraft --env production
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
ExecStart=/usr/bin/npx tsx server.ts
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

## 7. Cloud Hosting Notes (Cloud Run, Railway, Fly.io)

1. Set **Build Command**: `npm install && npm run build`
2. Set **Start Command**: `NODE_ENV=production npx tsx server.ts`
3. Expose port `3000` (or bind `process.env.PORT` automatically supported by `server.ts`).
4. Configure environment variables (`GEMINI_API_KEY`, `APP_URL=https://your-production-domain`, plus desired OAuth/AI secrets) in the platform's secret manager.
5. Verify runtime health via `GET /api/health`.
