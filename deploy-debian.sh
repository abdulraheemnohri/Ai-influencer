#!/usr/bin/env bash
# ==============================================================================
# PulseCraft Influencer AI Agent Studio — Production Debian Deployment Script
# Target: Linux Debian 11 (Bullseye) / Debian 12 (Bookworm)
# Architecture: Node.js 24 LTS + systemd supervisor + Nginx Reverse Proxy (WS)
# Mode: Private Personnel Studio (Non-Public)
# Repository: https://github.com/abdulraheemnohri/Ai-influencer
# ==============================================================================

set -euo pipefail

# Visual color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
CYAN='\033[0;36m'
YELLOW='\033[1;33m'
BOLD='\033[1m'
NC='\033[0m'

echo -e "${CYAN}${BOLD}"
echo "================================================================================"
echo "    PulseCraft Influencer AI Agent Studio — Debian 11/12 Automated Deployer    "
echo "    Private Personnel Mode · Self-Hosted Systemd + Nginx with /ws/live Support   "
echo "================================================================================"
echo -e "${NC}"

# 1. Root verification
if [[ $EUID -ne 0 ]]; then
   echo -e "${RED}[ERROR] This installer must be executed as root or with sudo:${NC}"
   echo "        sudo ./deploy-debian.sh"
   exit 1
fi

# 2. OS distribution check
if [[ -f /etc/os-release ]]; then
  . /etc/os-release
  echo -e "${BLUE}[INFO] Detected Operating System:${NC} $PRETTY_NAME ($ID $VERSION_ID)"
  if [[ "$ID" != "debian" && "$ID" != "ubuntu" && "${ID_LIKE:-}" != *"debian"* ]]; then
    echo -e "${YELLOW}[WARNING] This script is optimized for Linux Debian 11/12. Proceeding with standard Debian compatibility...${NC}"
  fi
else
  echo -e "${YELLOW}[WARNING] /etc/os-release not found. Assuming Debian Linux environment.${NC}"
fi

# 3. Determine real non-root user and directory
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_USER="${SUDO_USER:-$(logname 2>/dev/null || echo "root")}"

echo -e "${BLUE}[INFO] Deployment directory:${NC} $APP_DIR"
echo -e "${BLUE}[INFO] Service user:${NC} $APP_USER"

# 4. Install essential Linux Debian packages
echo -e "\n${CYAN}==> [1/7] Updating apt package lists and installing core dependencies...${NC}"
apt-get update -y
apt-get install -y curl wget git build-essential ufw nginx

# 5. Check / Install Node.js 24 LTS via official NodeSource
echo -e "\n${CYAN}==> [2/7] Checking Node.js runtime version...${NC}"
NODE_NEEDS_INSTALL=false
if command -v node >/dev/null 2>&1; then
  NODE_VER=$(node -v | sed 's/v//')
  NODE_MAJOR=$(echo "$NODE_VER" | cut -d'.' -f1)
  NODE_MINOR=$(echo "$NODE_VER" | cut -d'.' -f2)
  if [[ "$NODE_MAJOR" -lt 24 || ( "$NODE_MAJOR" -eq 24 && "$NODE_MINOR" -lt 12 ) ]]; then
    echo -e "${YELLOW}[NOTICE] Installed Node.js version $(node -v) is older than v24.12. Upgrading to Node 24 LTS...${NC}"
    NODE_NEEDS_INSTALL=true
  else
    echo -e "${GREEN}[OK] Node.js $(node -v) is already installed.${NC}"
  fi
else
  NODE_NEEDS_INSTALL=true
fi

if [[ "$NODE_NEEDS_INSTALL" = true ]]; then
  echo -e "${BLUE}[INFO] Adding NodeSource Node.js 24.x repository for Debian...${NC}"
  curl -fsSL https://deb.nodesource.com/setup_24.x | bash -
  apt-get install -y nodejs
  echo -e "${GREEN}[OK] Installed Node.js $(node -v) and npm $(npm -v).${NC}"
fi

# 6. Ensure Environment File exists
echo -e "\n${CYAN}==> [3/7] Verifying environment configuration...${NC}"
if [[ ! -f "$APP_DIR/.env.local" ]]; then
  if [[ -f "$APP_DIR/.env.example" ]]; then
    echo -e "${YELLOW}[NOTICE] Creating .env.local from .env.example template...${NC}"
    cp "$APP_DIR/.env.example" "$APP_DIR/.env.local"
    chown "$APP_USER:$APP_USER" "$APP_DIR/.env.local"
    chmod 600 "$APP_DIR/.env.local"
    echo -e "${YELLOW}[ACTION REQUIRED] Edit $APP_DIR/.env.local to add your GEMINI_API_KEY and secrets!${NC}"
  else
    touch "$APP_DIR/.env.local"
    chown "$APP_USER:$APP_USER" "$APP_DIR/.env.local"
    chmod 600 "$APP_DIR/.env.local"
  fi
else
  echo -e "${GREEN}[OK] Found existing .env.local file.${NC}"
fi

# 7. Install dependencies and build production application
echo -e "\n${CYAN}==> [4/7] Installing npm dependencies and compiling production build...${NC}"
cd "$APP_DIR"
sudo -u "$APP_USER" npm install
sudo -u "$APP_USER" npm run build

# 8. Create systemd supervisor service
echo -e "\n${CYAN}==> [5/7] Provisioning systemd supervisor unit (/etc/systemd/system/pulsecraft.service)...${NC}"
NODE_PATH="$(which node)"
NPX_PATH="$(which npx)"

cat > /etc/systemd/system/pulsecraft.service <<EOF
[Unit]
Description=PulseCraft Influencer AI Agent Studio (Private Personnel Instance)
Documentation=https://github.com/abdulraheemnohri/Ai-influencer
After=network.target

[Service]
Type=simple
User=${APP_USER}
WorkingDirectory=${APP_DIR}
Environment=NODE_ENV=production
Environment=PORT=3000
Environment=HOST=127.0.0.1
EnvironmentFile=-${APP_DIR}/.env.local
ExecStart=${NPX_PATH} tsx ${APP_DIR}/server.ts
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal
SyslogIdentifier=pulsecraft

# Debian Security Hardening
ProtectSystem=full
ProtectHome=read-only
NoNewPrivileges=true

[Install]
WantedBy=multi-user.target
EOF

systemctl daemon-reload
systemctl enable pulsecraft.service
systemctl restart pulsecraft.service
echo -e "${GREEN}[OK] pulsecraft.service enabled and started via systemd.${NC}"

# 9. Configure Nginx Reverse Proxy with WebSocket upgrade
echo -e "\n${CYAN}==> [6/7] Configuring Nginx reverse proxy with WebSocket /ws/live upgrade...${NC}"

NGINX_CONF="/etc/nginx/sites-available/pulsecraft"
cat > "$NGINX_CONF" <<'EOF'
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;

    # Client body limit for media/video uploads
    client_max_body_size 64M;

    # Gzip compression for high-performance delivery
    gzip on;
    gzip_vary on;
    gzip_proxied any;
    gzip_comp_level 6;
    gzip_types text/plain text/css text/xml application/json application/javascript application/rss+xml image/svg+xml;

    # Private Personnel Security & Anti-Indexing Headers
    add_header X-Robots-Tag "noindex, nofollow, noarchive, nosnippet" always;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;

    # Proxy all traffic to Node.js / server.ts
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;

        # WebSocket Upgrade Headers for /ws/live and Gemini Realtime Audio
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";

        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;

        # Timeouts for streaming and AI responses
        proxy_read_timeout 300s;
        proxy_connect_timeout 60s;
        proxy_send_timeout 300s;
        proxy_buffering off;
    }
}
EOF

# Disable default site if present and enable pulsecraft
if [[ -f /etc/nginx/sites-enabled/default ]]; then
  rm -f /etc/nginx/sites-enabled/default
fi
ln -sf /etc/nginx/sites-available/pulsecraft /etc/nginx/sites-enabled/pulsecraft

nginx -t
systemctl reload nginx
echo -e "${GREEN}[OK] Nginx configured and reloaded.${NC}"

# 10. Configure UFW Firewall
echo -e "\n${CYAN}==> [7/7] Configuring UFW Firewall for secure access...${NC}"
ufw allow 22/tcp || true
ufw allow 80/tcp || true
ufw allow 443/tcp || true
echo -e "${GREEN}[OK] Firewall ports 22, 80, and 443 opened.${NC}"

# 11. Final Success Banner
SERVER_IP=$(hostname -I 2>/dev/null | awk '{print $1}' || echo "localhost")

echo -e "\n${GREEN}${BOLD}================================================================================${NC}"
echo -e "${GREEN}${BOLD}    PULSECRAFT DEBIAN DEPLOYMENT COMPLETE!                                      ${NC}"
echo -e "${GREEN}${BOLD}================================================================================${NC}"
echo -e "Your Private Personnel Influencer Studio is running on Linux Debian."
echo -e "Access the studio URL: ${BOLD}http://${SERVER_IP}${NC} (or http://localhost)"
echo ""
echo -e "${CYAN}Systemd Service Management Commands:${NC}"
echo -e "  - View live logs:     ${BOLD}journalctl -u pulsecraft -f${NC}"
echo -e "  - Service status:     ${BOLD}systemctl status pulsecraft${NC}"
echo -e "  - Restart studio:     ${BOLD}systemctl restart pulsecraft${NC}"
echo -e "  - Stop studio:        ${BOLD}systemctl stop pulsecraft${NC}"
echo ""
echo -e "${YELLOW}Next Steps:${NC}"
echo -e "1. Edit ${BOLD}$APP_DIR/.env.local${NC} to set your GEMINI_API_KEY and platform secrets."
echo -e "2. Restart the service after updating secrets: ${BOLD}systemctl restart pulsecraft${NC}"
echo -e "3. (Optional) For HTTPS, install free Let's Encrypt TLS: ${BOLD}apt-get install -y certbot python3-certbot-nginx && certbot --nginx${NC}"
echo -e "${GREEN}================================================================================${NC}\n"
