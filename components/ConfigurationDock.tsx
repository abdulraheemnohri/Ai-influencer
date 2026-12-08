'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowUpRight,
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  KeyRound,
  LayoutDashboard,
  Monitor,
  Moon,
  RefreshCw,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Tablet,
  Terminal,
  X,
} from 'lucide-react';
import {
  PLATFORMS,
  type AiProviderId,
  type AiProviderInfo,
  type PlatformAuthRecord,
  type ScreenViewMode,
  type SocialPlatform,
  type StudioTab,
} from '@/lib/studio-types';

type DockTab = 'config' | 'install' | 'env' | 'docs';
type InstallMethodId =
  | 'npm'
  | 'bun'
  | 'pnpm'
  | 'yarn'
  | 'docker'
  | 'windows'
  | 'macos'
  | 'linux'
  | 'termux'
  | 'nvm';

interface ConfigurationDockProps {
  open: boolean;
  onClose: () => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  screenMode: ScreenViewMode;
  onChangeScreenMode: (mode: ScreenViewMode) => void;
  platform: SocialPlatform;
  onChangePlatform: (platform: SocialPlatform) => void;
  brandVoice: string;
  onChangeBrandVoice: (voice: string) => void;
  defaultProvider: { providerId: AiProviderId; modelId: string };
  platformAuths: PlatformAuthRecord[];
  scheduledCount: number;
  collisionCount: number;
  onNavigateTab: (tab: StudioTab) => void;
}

interface HealthSummary {
  status: string;
  nodeVersion?: string;
  geminiConfigured?: boolean;
  oauthPairsConfigured?: number;
  oauthTotalPlatforms?: number;
  aiProvidersConfigured?: number;
  queuedPostsInMemory?: number;
}

interface PlatformMetaSummary {
  platform: SocialPlatform;
  oauthReady: boolean;
  clientIdConfigured: boolean;
  clientSecretConfigured: boolean;
  clientIdEnv: string;
  clientSecretEnv: string;
}

const INSTALL_METHODS: Array<{
  id: InstallMethodId;
  label: string;
  badge: string;
  summary: string;
  commands: string;
  notes: string;
}> = [
  {
    id: 'npm',
    label: 'npm',
    badge: 'Node 20+ Default',
    summary: 'Standard Node.js package manager installation and custom server startup.',
    commands: `git clone <your-repo-url> pulsecraft-studio && cd pulsecraft-studio
cp .env.example .env.local
# Add GEMINI_API_KEY and APP_URL="http://localhost:3000" in .env.local
npm install
npm run dev

# Production build & start (keeps WebSocket /ws/live active)
npm run build
NODE_ENV=production npx tsx server.ts`,
    notes: 'Requires Node.js 20 LTS or newer. Dev server listens on http://localhost:3000.',
  },
  {
    id: 'bun',
    label: 'Bun',
    badge: 'bun.lock Included',
    summary: 'Ultra-fast dependency install and script execution using the included bun.lock.',
    commands: `# Install Bun (macOS / Linux / WSL): curl -fsSL https://bun.sh/install | bash
git clone <your-repo-url> pulsecraft-studio && cd pulsecraft-studio
cp .env.example .env.local
bun install
bun run dev

# Production
bun run build
NODE_ENV=production bunx tsx server.ts`,
    notes: 'Uses the workspace bun.lock directly for deterministic fast installs.',
  },
  {
    id: 'pnpm',
    label: 'pnpm',
    badge: 'Corepack / Strict',
    summary: 'Disk-efficient symlinked node_modules via Corepack pnpm.',
    commands: `corepack enable && corepack prepare pnpm@latest --activate
git clone <your-repo-url> pulsecraft-studio && cd pulsecraft-studio
cp .env.example .env.local
pnpm install
pnpm dev

# Production
pnpm build
NODE_ENV=production pnpm exec tsx server.ts`,
    notes: 'Ideal for monorepos and strict dependency isolation.',
  },
  {
    id: 'yarn',
    label: 'Yarn',
    badge: 'Classic / Berry',
    summary: 'Install and launch using Yarn scripts.',
    commands: `corepack enable
git clone <your-repo-url> pulsecraft-studio && cd pulsecraft-studio
cp .env.example .env.local
yarn install
yarn dev

# Production
yarn build
NODE_ENV=production yarn tsx server.ts`,
    notes: 'Supports Yarn 1.x and Yarn Modern via Corepack.',
  },
  {
    id: 'docker',
    label: 'Docker',
    badge: 'Container + Compose',
    summary: 'Isolated Alpine Node 22 container exposing HTTP + /ws/live on port 3000.',
    commands: `cp .env.example .env.local
# Populate GEMINI_API_KEY and APP_URL in .env.local

# Option 1: Docker Compose
docker compose up -d --build

# Option 2: Docker CLI
docker build -t pulsecraft-studio .
docker run -d --name pulsecraft -p 3000:3000 --env-file .env.local --restart unless-stopped pulsecraft-studio`,
    notes: 'See docs/INSTALLATION_AND_HOSTING.md for the full Dockerfile & docker-compose.yml templates.',
  },
  {
    id: 'windows',
    label: 'Windows',
    badge: 'PowerShell / WSL2',
    summary: 'Native Windows 10/11 winget setup or Ubuntu WSL2 environment.',
    commands: `winget install OpenJS.NodeJS.LTS
winget install Git.Git
git clone <your-repo-url> pulsecraft-studio
cd pulsecraft-studio
Copy-Item .env.example .env.local
notepad .env.local
npm install
npm run dev

# Production in PowerShell
npm run build
$env:NODE_ENV="production"; npx tsx server.ts`,
    notes: 'Optional LAN rule: New-NetFirewallRule -DisplayName "PulseCraft 3000" -Direction Inbound -Protocol TCP -LocalPort 3000 -Action Allow',
  },
  {
    id: 'macos',
    label: 'macOS',
    badge: 'Apple Silicon / Intel',
    summary: 'Homebrew toolchain setup plus optional PM2 background daemon.',
    commands: `brew install node@22 git
git clone <your-repo-url> pulsecraft-studio && cd pulsecraft-studio
cp .env.example .env.local && nano .env.local
npm install && npm run build

# Run with PM2 background manager
npm install -g pm2
pm2 start "npx tsx server.ts" --name pulsecraft --env production
pm2 save`,
    notes: 'Tested on Apple Silicon M1–M4 and Intel Macs.',
  },
  {
    id: 'linux',
    label: 'Linux',
    badge: 'apt / dnf / pacman + systemd',
    summary: 'System packages, systemd service unit, and Nginx/Caddy WebSocket proxy.',
    commands: `# Ubuntu / Debian
sudo apt update && sudo apt install -y curl git build-essential
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs

# Fedora: sudo dnf install -y nodejs git
# Arch:   sudo pacman -S --needed nodejs npm git

git clone <your-repo-url> pulsecraft-studio && cd pulsecraft-studio
cp .env.example .env.local
npm install && npm run build
NODE_ENV=production npx tsx server.ts`,
    notes: 'Copy the systemd unit and Nginx Upgrade header snippet from docs/INSTALLATION_AND_HOSTING.md.',
  },
  {
    id: 'termux',
    label: 'Android',
    badge: 'Termux Local Host',
    summary: 'Self-host directly on Android hardware using Termux from F-Droid/GitHub.',
    commands: `pkg update && pkg upgrade -y
pkg install -y nodejs-lts git
git clone <your-repo-url> pulsecraft-studio
cd pulsecraft-studio
cp .env.example .env.local && nano .env.local
npm install
npm run dev`,
    notes: 'Visit http://localhost:3000 in Android Chrome for the Material 3 mobile shell.',
  },
  {
    id: 'nvm',
    label: 'nvm / fnm',
    badge: 'Version Managers',
    summary: 'Pin Node.js 22 cleanly alongside other projects using nvm, fnm, or Volta.',
    commands: `# nvm
nvm install 22 && nvm use 22

# fnm (macOS / Linux / Windows)
fnm install 22 && fnm use 22

# Volta
volta install node@22 npm@10

npm install && npm run dev`,
    notes: 'Recommended if your system global Node is older than v20.',
  },
];

const DOC_SECTIONS = [
  {
    title: 'Repository Documentation Files',
    subtitle: 'Markdown references maintained inside the project root and /docs',
    items: [
      {
        path: 'README.md',
        summary: 'Master overview, feature map, quickstart commands for npm/bun/pnpm/yarn/Docker, and environment variable checklist.',
      },
      {
        path: 'docs/INSTALLATION_AND_HOSTING.md',
        summary: 'Complete installation & self-hosting manual: nvm/fnm/volta, Windows PowerShell & WSL2, macOS Homebrew & PM2, Linux systemd & Nginx/Caddy, Android Termux, Docker Compose, and Cloud Run/Railway.',
      },
      {
        path: 'docs/ARCHITECTURE.md',
        summary: 'Next.js 15 App Router + server.ts WebSocket /ws/live runtime, adaptive Mobile/Tablet/PC layout system, schedule simulation & collision/stagger algorithms.',
      },
      {
        path: 'docs/API_REFERENCE.md',
        summary: 'Contracts for all 27 REST API endpoints (/api/ai/*, /api/scheduler/*, /api/auth/platforms*, /api/workflows/execute, /api/workspace/*, /api/health) and /ws/live.',
      },
      {
        path: 'docs/OAUTH_AND_SECRETS.md',
        summary: 'Step-by-step OAuth 2.0 + PKCE setup, exact Callback URIs, Google Workspace client OAuth, and all 27 Settings -> Secrets keys.',
      },
    ],
  },
  {
    title: 'Scheduler Collision & Stagger Flow',
    subtitle: 'Deterministic peak-traffic and anti-overlap rules in lib/schedule-engine.ts',
    items: [
      {
        path: '1. Exact Conflict Flag',
        summary: 'Any 2+ active (non-Published) posts scheduled at the exact same minute on the same platform are visually highlighted in the queue with conflicting peer titles.',
      },
      {
        path: '2. Spacing Guardrail',
        summary: 'Checks platform-specific minimum spacing (e.g., X: 2h, TikTok: 3h, Instagram: 4h, LinkedIn: 6h, YouTube/Reddit: 8h) so back-to-back posts never cannibalize early velocity.',
      },
      {
        path: '3. Stagger Resolution',
        summary: 'Suggests the earliest conflict-free peak secondary/primary window or stepped buffer slot with 1-click per-post apply or batch Auto-Stagger All Conflicts.',
      },
    ],
  },
];

export default function ConfigurationDock({
  open,
  onClose,
  theme,
  onToggleTheme,
  screenMode,
  onChangeScreenMode,
  platform,
  onChangePlatform,
  brandVoice,
  onChangeBrandVoice,
  defaultProvider,
  platformAuths,
  scheduledCount,
  collisionCount,
  onNavigateTab,
}: ConfigurationDockProps) {
  const [dockTab, setDockTab] = useState<DockTab>('config');
  const [installMethod, setInstallMethod] = useState<InstallMethodId>('npm');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthSummary | null>(null);
  const [callbackUrl, setCallbackUrl] = useState('http://localhost:3000/api/auth/platforms/callback');
  const [platformMeta, setPlatformMeta] = useState<PlatformMetaSummary[]>([]);
  const [providers, setProviders] = useState<AiProviderInfo[]>([]);
  const [loadingEnv, setLoadingEnv] = useState(false);

  const loadDiagnostics = useCallback(async () => {
    setLoadingEnv(true);
    try {
      const [hRes, aRes, pRes] = await Promise.all([
        fetch('/api/health'),
        fetch('/api/auth/platforms'),
        fetch('/api/ai/providers'),
      ]);
      if (hRes.ok) {
        const hData = (await hRes.json()) as HealthSummary;
        setHealth(hData);
      }
      if (aRes.ok) {
        const aData = (await aRes.json()) as {
          callbackUrl?: string;
          platforms?: PlatformMetaSummary[];
        };
        if (aData.callbackUrl) setCallbackUrl(aData.callbackUrl);
        if (Array.isArray(aData.platforms)) setPlatformMeta(aData.platforms);
      }
      if (pRes.ok) {
        const pData = (await pRes.json()) as { providers?: AiProviderInfo[] };
        if (Array.isArray(pData.providers)) setProviders(pData.providers);
      }
    } catch {
      // ignore network failure in offline preview
    } finally {
      setLoadingEnv(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    Promise.resolve().then(() => {
      loadDiagnostics();
    });
  }, [open, loadDiagnostics]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  const copyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // ignore clipboard error
    }
  };

  const activeMethod =
    INSTALL_METHODS.find((m) => m.id === installMethod) || INSTALL_METHODS[0];

  const connectedPlatformsCount = platformAuths.filter(
    (p) => p.status === 'Connected (OAuth)' || p.status === 'Delegated Workspace'
  ).length;

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-slate-950/55 backdrop-blur-[2px]"
          />

          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            role="dialog"
            aria-modal="true"
            aria-label="Configuration, Installation, and Documentation Dock"
            className="relative z-10 h-full w-full max-w-xl bg-white dark:bg-[#0D1424] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Dock Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                  Configuration &amp; Docs Dock
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                  {scheduledCount} queued · {collisionCount} conflict(s) · {connectedPlatformsCount}/10 platforms ready
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close configuration dock"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Segmented Dock Tabs */}
            <div className="px-5 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 shrink-0">
              <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900">
                {(
                  [
                    { id: 'config', label: 'Studio', icon: <SlidersHorizontal className="h-3.5 w-3.5" /> },
                    { id: 'install', label: 'Install', icon: <Terminal className="h-3.5 w-3.5" /> },
                    { id: 'env', label: 'Secrets', icon: <KeyRound className="h-3.5 w-3.5" /> },
                    { id: 'docs', label: 'Docs', icon: <BookOpen className="h-3.5 w-3.5" /> },
                  ] as Array<{ id: DockTab; label: string; icon: React.ReactNode }>
                ).map((tab) => {
                  const active = dockTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDockTab(tab.id)}
                      className={`min-h-[34px] inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {dockTab === 'config' && (
                <div className="space-y-5">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Appearance &amp; Viewport Mode
                      </span>
                      <button
                        type="button"
                        onClick={onToggleTheme}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        {theme === 'dark' ? (
                          <Sun className="h-3.5 w-3.5" />
                        ) : (
                          <Moon className="h-3.5 w-3.5" />
                        )}
                        <span>{theme === 'dark' ? 'Daylight Mode' : 'Dark Mode'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-4 gap-1.5">
                      {(
                        [
                          { id: 'auto', label: 'Auto', icon: <LayoutDashboard className="h-3.5 w-3.5" /> },
                          { id: 'mobile', label: 'Mobile', icon: <Smartphone className="h-3.5 w-3.5" /> },
                          { id: 'tablet', label: 'Tablet', icon: <Tablet className="h-3.5 w-3.5" /> },
                          { id: 'pc', label: 'PC', icon: <Monitor className="h-3.5 w-3.5" /> },
                        ] as Array<{ id: ScreenViewMode; label: string; icon: React.ReactNode }>
                      ).map((mode) => (
                        <button
                          key={mode.id}
                          type="button"
                          onClick={() => onChangeScreenMode(mode.id)}
                          className={`min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-medium transition-colors ${
                            screenMode === mode.id
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500/60 dark:bg-indigo-500/15 dark:text-indigo-200'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {mode.icon}
                          <span>{mode.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Active Target Platform ({platform})
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                      {PLATFORMS.map((p) => (
                        <button
                          key={p}
                          type="button"
                          onClick={() => onChangePlatform(p)}
                          className={`min-h-[36px] rounded-lg border px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                            platform === p
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500/60 dark:bg-indigo-500/15 dark:text-indigo-200'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {p}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                    <label
                      htmlFor="dock-brand-voice"
                      className="block text-xs font-semibold text-slate-800 dark:text-slate-200"
                    >
                      Global Creator Brand Voice
                    </label>
                    <textarea
                      id="dock-brand-voice"
                      rows={2}
                      value={brandVoice}
                      onChange={(e) => onChangeBrandVoice(e.target.value)}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                    />
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Default AI route: {defaultProvider.providerId} / {defaultProvider.modelId}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateTab('scheduler');
                        onClose();
                      }}
                      className="min-h-[40px] inline-flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                    >
                      <span>Multi-Scheduler</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateTab('auth');
                        onClose();
                      }}
                      className="min-h-[40px] inline-flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                    >
                      <span>Platform Auth</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateTab('providers');
                        onClose();
                      }}
                      className="min-h-[40px] inline-flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                    >
                      <span>AI Providers</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onNavigateTab('settings');
                        onClose();
                      }}
                      className="min-h-[40px] inline-flex items-center justify-between rounded-lg bg-slate-900 dark:bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-indigo-500"
                    >
                      <span>Full Settings</span>
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              )}

              {dockTab === 'install' && (
                <div className="space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Select Package Manager, OS, or Container Method (10)
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                      {INSTALL_METHODS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setInstallMethod(m.id)}
                          className={`min-h-[36px] rounded-lg border px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                            installMethod === m.id
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500/60 dark:bg-indigo-500/15 dark:text-indigo-200'
                              : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {activeMethod.label} · {activeMethod.badge}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {activeMethod.summary}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(`cmd-${activeMethod.id}`, activeMethod.commands)
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1424] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 shrink-0"
                      >
                        {copiedKey === `cmd-${activeMethod.id}` ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {copiedKey === `cmd-${activeMethod.id}` ? 'Copied' : 'Copy'}
                        </span>
                      </button>
                    </div>

                    <pre className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-950 text-slate-100 p-3 text-[11px] font-mono overflow-x-auto leading-relaxed">
                      {activeMethod.commands}
                    </pre>

                    <p className="text-[11px] text-slate-600 dark:text-slate-400">
                      {activeMethod.notes}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2 text-xs">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">
                      Runtime Entrypoint &amp; Port 3000 Note
                    </p>
                    <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                      Always launch via <span className="font-mono">server.ts</span> (<span className="font-mono">npm run dev</span>, <span className="font-mono">bun run dev</span>, or <span className="font-mono">NODE_ENV=production npx tsx server.ts</span>) instead of <span className="font-mono">next start</span> alone so WebSocket <span className="font-mono">/ws/live</span> upgrades remain active.
                    </p>
                  </div>
                </div>
              )}

              {dockTab === 'env' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Live server-side secret readiness (secrets remain strictly on server).
                    </p>
                    <button
                      type="button"
                      onClick={loadDiagnostics}
                      disabled={loadingEnv}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <RefreshCw
                        className={`h-3.5 w-3.5 ${loadingEnv ? 'animate-spin' : ''}`}
                      />
                      <span>Refresh</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                      <span className="text-slate-500 dark:text-slate-400">Gemini API Key</span>
                      <p className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        {health?.geminiConfigured ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                            <span>Configured</span>
                          </>
                        ) : (
                          <>
                            <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                            <span>Add in Settings → Secrets</span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                      <span className="text-slate-500 dark:text-slate-400">Runtime &amp; Queue</span>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {health?.status === 'ok' ? 'Healthy' : 'Checking'} ·{' '}
                        {health?.queuedPostsInMemory ?? scheduledCount} queue items
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        OAuth 2.0 Redirect / Callback URI
                      </span>
                      <button
                        type="button"
                        onClick={() => copyText('cb-uri', callbackUrl)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400"
                      >
                        {copiedKey === 'cb-uri' ? (
                          <Check className="h-3.5 w-3.5" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedKey === 'cb-uri' ? 'Copied' : 'Copy URI'}</span>
                      </button>
                    </div>
                    <p className="font-mono text-[11px] break-all rounded-md bg-slate-50 dark:bg-slate-900/75 border border-slate-200 dark:border-slate-800 px-2.5 py-1.5 text-slate-700 dark:text-slate-300">
                      {callbackUrl}
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/70">
                    <div className="px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                      <span>Platform OAuth Credentials (10)</span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {platformMeta.filter((m) => m.oauthReady).length}/{platformMeta.length || 10}
                      </span>
                    </div>
                    {platformMeta.map((m) => (
                      <div
                        key={m.platform}
                        className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-slate-100">
                            {m.platform}
                          </p>
                          <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate">
                            {m.clientIdEnv} · {m.clientSecretEnv}
                          </p>
                        </div>
                        <span
                          className={`font-medium shrink-0 ${
                            m.oauthReady
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {m.oauthReady ? 'Ready' : 'Needs Env'}
                        </span>
                      </div>
                    ))}
                  </div>

                  {providers.length > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/70">
                      <div className="px-3.5 py-2.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        AI Provider Keys
                      </div>
                      {providers.map((prov) => (
                        <div
                          key={prov.id}
                          className="px-3.5 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <span className="text-slate-800 dark:text-slate-200">
                            {prov.name} ({prov.envVar})
                          </span>
                          <span
                            className={
                              prov.configured
                                ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                                : 'text-slate-500 dark:text-slate-400'
                            }
                          >
                            {prov.configured ? 'Configured' : 'Unset'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      onNavigateTab('settings');
                      onClose();
                    }}
                    className="w-full min-h-[40px] rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 transition-colors"
                  >
                    Open Full Environment &amp; Secrets Manager
                  </button>
                </div>
              )}

              {dockTab === 'docs' && (
                <div className="space-y-4">
                  {DOC_SECTIONS.map((section) => (
                    <div
                      key={section.title}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3"
                    >
                      <div>
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                          {section.title}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {section.subtitle}
                        </p>
                      </div>
                      <div className="space-y-2.5">
                        {section.items.map((item) => (
                          <div
                            key={item.path}
                            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 p-3 space-y-1"
                          >
                            <p className="font-mono text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                              {item.path}
                            </p>
                            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                              {item.summary}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
