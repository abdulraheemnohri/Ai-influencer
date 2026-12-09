'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  KeyRound,
  LayoutDashboard,
  Monitor,
  Moon,
  RefreshCw,
  RotateCcw,
  Save,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Tablet,
  Terminal,
  Upload,
  X,
} from 'lucide-react';
import {
  PLATFORMS,
  type AiProviderId,
  type AiProviderInfo,
  type PlatformAuthRecord,
  type ProjectControlConfig,
  type SchedulerCadence,
  type ScreenViewMode,
  type SocialPlatform,
  type StudioTab,
} from '@/lib/studio-types';

type DockTab = 'config' | 'install' | 'env';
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
  onSelectDefaultProvider: (providerId: AiProviderId, modelId: string) => void;
  projectConfig: ProjectControlConfig;
  onUpdateProjectConfig: (patch: Partial<ProjectControlConfig>) => void;
  onExportProjectBackup: () => void;
  onImportProjectBackup: (file: File) => Promise<{ ok: boolean; message: string }>;
  onSyncServerState: () => Promise<{ ok: boolean; message: string }>;
  onResetWorkspaceDefaults: () => Promise<void>;
  platformAuths: PlatformAuthRecord[];
  adminToken: string;
  scheduledCount: number;
  collisionCount: number;
  onNavigateTab: (tab: StudioTab) => void;
}

interface HealthSummary {
  ok: boolean;
  runtime?: string;
  serverTime?: string;
  geminiConfigured?: boolean;
  configuredProviders?: number;
  totalProviders?: number;
  queueLength?: number;
  publishLogCount?: number;
  connectedOAuthCount?: number;
}

interface PlatformMetaSummary {
  platform: SocialPlatform;
  oauthReady: boolean;
  clientIdConfigured: boolean;
  clientSecretConfigured: boolean;
  clientIdEnv: string;
  clientSecretEnv: string;
}

const TIMEZONES = [
  { id: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { id: 'America/New_York', label: 'Eastern Time (ET)' },
  { id: 'Europe/London', label: 'London (GMT/BST)' },
  { id: 'Asia/Dubai', label: 'Dubai (GST)' },
  { id: 'Asia/Karachi', label: 'Pakistan (PKT)' },
  { id: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { id: 'UTC', label: 'UTC' },
];

const MODULE_LINKS: Array<{ id: StudioTab; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'strategy', label: 'Strategy Copilot' },
  { id: 'engagement', label: 'Comments & DMs' },
  { id: 'scheduler', label: 'Multi-Scheduler' },
  { id: 'workflows', label: 'Workflows' },
  { id: 'research', label: 'Research & Match' },
  { id: 'media', label: 'Visual Studio' },
  { id: 'voice', label: 'Voice & Audio' },
  { id: 'auth', label: 'Platform Auth' },
  { id: 'providers', label: 'AI Providers' },
  { id: 'workspace', label: 'Workspace Ops' },
  { id: 'settings', label: 'Full Settings' },
];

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
    badge: 'Node 24+ Default',
    summary: 'Standard Node.js package manager installation and custom server startup.',
    commands: `git clone https://github.com/abdulraheemnohri/Ai-influencer.git && cd Ai-influencer
cp .env.example .env.local
# Add GEMINI_API_KEY and APP_URL="http://localhost:3000" in .env.local
npm install
npm run dev

# Production build & start (keeps WebSocket /ws/live active)
npm run build
NODE_ENV=production npx tsx server.ts`,
    notes: 'Requires Node.js 24.12 LTS or newer. Dev server listens on http://localhost:3000.',
  },
  {
    id: 'bun',
    label: 'Bun',
    badge: 'bun.lock Included',
    summary: 'Ultra-fast dependency install and script execution using the included bun.lock.',
    commands: `# Install Bun (macOS / Linux / WSL): curl -fsSL https://bun.sh/install | bash
git clone https://github.com/abdulraheemnohri/Ai-influencer.git && cd Ai-influencer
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
git clone https://github.com/abdulraheemnohri/Ai-influencer.git && cd Ai-influencer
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
git clone https://github.com/abdulraheemnohri/Ai-influencer.git && cd Ai-influencer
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
    summary: 'Isolated Alpine Node 24 container exposing HTTP + /ws/live on port 3000.',
    commands: `cp .env.example .env.local
# Populate GEMINI_API_KEY and APP_URL in .env.local

# Option 1: Docker Compose
docker compose up -d --build

# Option 2: Docker CLI
docker build -t pulsecraft-studio .
docker run -d --name pulsecraft -p 3000:3000 --env-file .env.local --restart unless-stopped pulsecraft-studio`,
    notes: 'Refer to the GitHub repository (github.com/abdulraheemnohri/Ai-influencer) for full Dockerfile & docker-compose.yml templates.',
  },
  {
    id: 'windows',
    label: 'Windows',
    badge: 'PowerShell / WSL2',
    summary: 'Native Windows 10/11 winget setup or Ubuntu WSL2 environment.',
    commands: `winget install OpenJS.NodeJS.LTS
winget install Git.Git
git clone https://github.com/abdulraheemnohri/Ai-influencer.git
cd Ai-influencer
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
git clone https://github.com/abdulraheemnohri/Ai-influencer.git && cd Ai-influencer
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
curl -fsSL https://deb.nodesource.com/setup_24.x | sudo -E bash -
sudo apt install -y nodejs

# Fedora: sudo dnf install -y nodejs git
# Arch:   sudo pacman -S --needed nodejs npm git

git clone https://github.com/abdulraheemnohri/Ai-influencer.git && cd Ai-influencer
cp .env.example .env.local
npm install && npm run build
NODE_ENV=production npx tsx server.ts`,
    notes: 'Copy the systemd unit and Nginx Upgrade header snippet from the repository self-hosting guide on GitHub.',
  },
  {
    id: 'termux',
    label: 'Android',
    badge: 'Termux Local Host',
    summary: 'Self-host directly on Android hardware using Termux from F-Droid/GitHub.',
    commands: `pkg update && pkg upgrade -y
pkg install -y nodejs-lts git
git clone https://github.com/abdulraheemnohri/Ai-influencer.git
cd Ai-influencer
cp .env.example .env.local && nano .env.local
npm install
npm run dev`,
    notes: 'Visit http://localhost:3000 in Android Chrome for the Material 3 mobile shell.',
  },
  {
    id: 'nvm',
    label: 'nvm / fnm',
    badge: 'Version Managers',
    summary: 'Pin Node.js 24 cleanly alongside other projects using nvm, fnm, or Volta.',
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



function getPlatformCredentialStatus(meta: PlatformMetaSummary): {
  missingBoth: boolean;
  missingId: boolean;
  missingSecret: boolean;
  ready: boolean;
  badgeText: string;
} {
  const missingId = !meta.clientIdConfigured;
  const missingSecret = !meta.clientSecretConfigured;
  if (missingId && missingSecret) {
    return {
      missingBoth: true,
      missingId: true,
      missingSecret: true,
      ready: false,
      badgeText: 'Missing Client ID & Secret',
    };
  }
  if (missingId) {
    return {
      missingBoth: false,
      missingId: true,
      missingSecret: false,
      ready: false,
      badgeText: 'Missing Client ID',
    };
  }
  if (missingSecret) {
    return {
      missingBoth: false,
      missingId: false,
      missingSecret: true,
      ready: false,
      badgeText: 'Missing Client Secret',
    };
  }
  return {
    missingBoth: false,
    missingId: false,
    missingSecret: false,
    ready: true,
    badgeText: 'Client ID & Secret Ready',
  };
}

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
  onSelectDefaultProvider,
  projectConfig,
  onUpdateProjectConfig,
  onExportProjectBackup,
  onImportProjectBackup,
  onSyncServerState,
  onResetWorkspaceDefaults,
  platformAuths,
  adminToken,
  scheduledCount,
  collisionCount,
  onNavigateTab,
}: ConfigurationDockProps) {
  const [dockTab, setDockTab] = useState<DockTab>('config');
  const [installMethod, setInstallMethod] = useState<InstallMethodId>('npm');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [health, setHealth] = useState<HealthSummary | null>(null);
  const [callbackUrl, setCallbackUrl] = useState(
    'http://localhost:3000/api/auth/platforms/callback'
  );
  const [platformMeta, setPlatformMeta] = useState<PlatformMetaSummary[]>([]);
  const [providers, setProviders] = useState<AiProviderInfo[]>([]);
  const [loadingEnv, setLoadingEnv] = useState(false);
  const [onlyShowMissingEnv, setOnlyShowMissingEnv] = useState(false);
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const loadDiagnostics = useCallback(async () => {
    setLoadingEnv(true);
    try {
      const [hRes, aRes, pRes] = await Promise.all([
        fetch('/api/health'),
        fetch('/api/auth/platforms', { headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : undefined }),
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
  }, [adminToken]);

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

  const handleSyncNow = async () => {
    if (syncing) return;
    setSyncing(true);
    setSyncNotice(null);
    const res = await onSyncServerState();
    setSyncNotice(res.message);
    setSyncing(false);
    setTimeout(() => setSyncNotice(null), 3000);
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const res = await onImportProjectBackup(file);
    setSyncNotice(res.message);
    setTimeout(() => setSyncNotice(null), 3500);
  };

  const activeMethod =
    INSTALL_METHODS.find((m) => m.id === installMethod) || INSTALL_METHODS[0];

  const connectedPlatformsCount = platformAuths.filter(
    (p) => p.status === 'Connected (OAuth)' || p.status === 'Delegated Workspace'
  ).length;

  const missingOAuthPlatforms = platformMeta.filter((m) => !m.oauthReady);
  const uniqueProviderByEnv = new Map<string, AiProviderInfo>();
  for (const prov of providers) {
    if (!uniqueProviderByEnv.has(prov.envVar)) {
      uniqueProviderByEnv.set(prov.envVar, prov);
    }
  }
  const uniqueProviders = Array.from(uniqueProviderByEnv.values());
  const missingAiProviders = uniqueProviders.filter((p) => !p.configured);
  const totalMissingEntities =
    missingOAuthPlatforms.length + missingAiProviders.length;

  const selectedProviderObj = providers.find(
    (p) => p.id === defaultProvider.providerId
  );

  const visiblePlatformMeta = onlyShowMissingEnv
    ? missingOAuthPlatforms
    : platformMeta;
  const visibleProviders = onlyShowMissingEnv
    ? missingAiProviders
    : uniqueProviders;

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
            aria-label="Project Control & Configuration Dock"
            className="relative z-10 h-full w-full max-w-xl bg-white dark:bg-[#0D1424] border-l border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Dock Header */}
            <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="flex items-center gap-2 min-w-0">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 truncate">
                    {projectConfig.workspaceName} Control Dock
                  </h2>
                  {totalMissingEntities > 0 && (
                    <button
                      type="button"
                      onClick={() => setDockTab('env')}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 hover:underline shrink-0 tabular-nums"
                    >
                      <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                      <span>{totalMissingEntities} missing keys</span>
                    </button>
                  )}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                  {projectConfig.creatorHandle} · {scheduledCount} queued ·{' '}
                  {collisionCount} conflict(s) · {connectedPlatformsCount}/10 ready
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
                    {
                      id: 'config',
                      label: 'Project',
                      icon: <SlidersHorizontal className="h-3.5 w-3.5" />,
                    },
                    {
                      id: 'env',
                      label: 'Secrets',
                      icon:
                        totalMissingEntities > 0 ? (
                          <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                        ) : (
                          <KeyRound className="h-3.5 w-3.5" />
                        ),
                    },
                    {
                      id: 'install',
                      label: 'Install',
                      icon: <Terminal className="h-3.5 w-3.5" />,
                    },
                  ] as Array<{ id: DockTab; label: string; icon: React.ReactNode }>
                ).map((tab) => {
                  const active = dockTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setDockTab(tab.id)}
                      className={`min-h-[34px] inline-flex items-center justify-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                        active
                          ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {tab.icon}
                      <span>{tab.label}</span>
                      {tab.id === 'env' && totalMissingEntities > 0 && (
                        <span className="font-mono text-[10px] font-bold text-amber-700 dark:text-amber-300">
                          {totalMissingEntities}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Scrollable Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-5">
              {dockTab === 'config' && (
                <div className="space-y-5">
                  {syncNotice && (
                    <div className="rounded-lg border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50 dark:bg-indigo-500/15 px-3 py-2 text-xs text-indigo-800 dark:text-indigo-200">
                      {syncNotice}
                    </div>
                  )}

                  {/* Project Identity & Defaults */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Project Identity &amp; Defaults
                      </span>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        Synced to /api/settings
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="dock-workspace-name"
                          className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                        >
                          Workspace Name
                        </label>
                        <input
                          id="dock-workspace-name"
                          type="text"
                          value={projectConfig.workspaceName}
                          onChange={(e) =>
                            onUpdateProjectConfig({
                              workspaceName: e.target.value,
                            })
                          }
                          className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="dock-creator-handle"
                          className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                        >
                          Primary Creator Handle
                        </label>
                        <input
                          id="dock-creator-handle"
                          type="text"
                          value={projectConfig.creatorHandle}
                          onChange={(e) =>
                            onUpdateProjectConfig({
                              creatorHandle: e.target.value,
                            })
                          }
                          className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="dock-timezone"
                          className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                        >
                          Default Audience Timezone
                        </label>
                        <select
                          id="dock-timezone"
                          value={projectConfig.timezone}
                          onChange={(e) =>
                            onUpdateProjectConfig({ timezone: e.target.value })
                          }
                          className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                        >
                          {TIMEZONES.map((tz) => (
                            <option key={tz.id} value={tz.id}>
                              {tz.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="dock-cadence"
                          className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                        >
                          Default Posting Cadence
                        </label>
                        <select
                          id="dock-cadence"
                          value={projectConfig.cadence}
                          onChange={(e) =>
                            onUpdateProjectConfig({
                              cadence: e.target.value as SchedulerCadence,
                            })
                          }
                          className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                        >
                          <option value="prime">Prime Windows Only</option>
                          <option value="balanced">Balanced Daily</option>
                          <option value="high">High-Frequency</option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="space-y-1">
                        <label
                          htmlFor="dock-provider"
                          className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                        >
                          Default AI Provider
                        </label>
                        <select
                          id="dock-provider"
                          value={defaultProvider.providerId}
                          onChange={(e) => {
                            const id = e.target.value as AiProviderId;
                            const match = providers.find((p) => p.id === id);
                            onSelectDefaultProvider(
                              id,
                              match?.defaultModel || defaultProvider.modelId
                            );
                          }}
                          className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                        >
                          {providers.length > 0 ? (
                            providers.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name}
                              </option>
                            ))
                          ) : (
                            <option value={defaultProvider.providerId}>
                              {defaultProvider.providerId}
                            </option>
                          )}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label
                          htmlFor="dock-model"
                          className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                        >
                          Default Model
                        </label>
                        <select
                          id="dock-model"
                          value={defaultProvider.modelId}
                          onChange={(e) =>
                            onSelectDefaultProvider(
                              defaultProvider.providerId,
                              e.target.value
                            )
                          }
                          className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-1.5 text-xs text-slate-800 dark:text-slate-200"
                        >
                          {selectedProviderObj ? (
                            selectedProviderObj.models.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.label}
                              </option>
                            ))
                          ) : (
                            <option value={defaultProvider.modelId}>
                              {defaultProvider.modelId}
                            </option>
                          )}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Automation Guardrails */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                        Project Automation &amp; Safety Guardrails
                      </span>
                      <span className="text-[11px] font-mono tabular-nums text-indigo-600 dark:text-indigo-400">
                        Min Score {projectConfig.minReadinessScore}%
                      </span>
                    </div>

                    <div className="space-y-2">
                      {(
                        [
                          {
                            key: 'autoFlagCollisions',
                            label: 'Flag Same-Time Same-Platform Collisions',
                          },
                          {
                            key: 'requireDecisionGate',
                            label: 'Enforce Gemini Decision 1 Quality Gate',
                          },
                          {
                            key: 'enforceDailyCaps',
                            label: 'Enforce Per-Platform Daily Rate Caps',
                          },
                          {
                            key: 'autoSuggestHashtags',
                            label: 'Auto-Tag Newly Queued Drafts',
                          },
                        ] as Array<{
                          key: keyof ProjectControlConfig;
                          label: string;
                        }>
                      ).map((flag) => {
                        const checked = Boolean(projectConfig[flag.key]);
                        return (
                          <label
                            key={flag.key}
                            className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 px-3 py-2 cursor-pointer"
                          >
                            <span className="text-xs text-slate-700 dark:text-slate-200">
                              {flag.label}
                            </span>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={(e) =>
                                onUpdateProjectConfig({
                                  [flag.key]: e.target.checked,
                                })
                              }
                              className="h-4 w-4 accent-indigo-600 rounded"
                            />
                          </label>
                        );
                      })}

                      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/50 px-3 py-2 space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <label
                            htmlFor="dock-min-score"
                            className="text-slate-700 dark:text-slate-200"
                          >
                            Publish Readiness Confidence Threshold
                          </label>
                          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                            {projectConfig.minReadinessScore}%
                          </span>
                        </div>
                        <input
                          id="dock-min-score"
                          type="range"
                          min={40}
                          max={95}
                          step={5}
                          value={projectConfig.minReadinessScore}
                          onChange={(e) =>
                            onUpdateProjectConfig({
                              minReadinessScore: Number(e.target.value),
                            })
                          }
                          className="w-full accent-indigo-600"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Appearance & Viewport Mode */}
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

                  {/* Active Target Platform */}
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

                  {/* Global Brand Voice */}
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
                  </div>

                  {/* Project Backup, Sync & Reset */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Project State, Backup &amp; Server Sync
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleSyncNow}
                        disabled={syncing}
                        className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
                      >
                        <Save className="h-3.5 w-3.5" />
                        <span>{syncing ? 'Syncing...' : 'Sync to Server'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={onExportProjectBackup}
                        className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Export JSON</span>
                      </button>

                      <input
                        ref={importInputRef}
                        type="file"
                        accept="application/json,.json"
                        onChange={handleImportFile}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => importInputRef.current?.click()}
                        className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        <span>Import JSON</span>
                      </button>

                      {!confirmReset ? (
                        <button
                          type="button"
                          onClick={() => setConfirmReset(true)}
                          className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-red-200 dark:border-red-500/35 px-3 py-2 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          <span>Reset Defaults</span>
                        </button>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={async () => {
                              await onResetWorkspaceDefaults();
                              setConfirmReset(false);
                              setSyncNotice('Workspace & settings restored to defaults.');
                              setTimeout(() => setSyncNotice(null), 2600);
                            }}
                            className="flex-1 min-h-[38px] rounded-lg bg-red-600 px-2.5 py-2 text-xs font-semibold text-white hover:bg-red-700"
                          >
                            Confirm Reset
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmReset(false)}
                            className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-2 text-xs font-medium text-slate-600 dark:text-slate-300"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Quick Jump Across All 12 Studio Modules */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-2.5">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Jump to Any Studio Module ({MODULE_LINKS.length})
                    </p>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {MODULE_LINKS.map((mod) => (
                        <button
                          key={mod.id}
                          type="button"
                          onClick={() => {
                            onNavigateTab(mod.id);
                            onClose();
                          }}
                          className="min-h-[38px] inline-flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800/70"
                        >
                          <span className="truncate">{mod.label}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {dockTab === 'env' && (
                <div className="space-y-4">
                  {/* Top Action + Filter Row */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Live server environment readiness (secrets remain server-only).
                    </p>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setOnlyShowMissingEnv((prev) => !prev)}
                        className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                          onlyShowMissingEnv
                            ? 'border-amber-400 bg-amber-50 text-amber-800 dark:border-amber-500/50 dark:bg-amber-500/15 dark:text-amber-200'
                            : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>
                          {onlyShowMissingEnv ? 'Showing Missing Only' : 'Filter Missing'}
                        </span>
                      </button>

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
                  </div>

                  {/* Missing Credentials Summary Warning Banner */}
                  {totalMissingEntities > 0 && (
                    <div
                      role="status"
                      className="rounded-xl border border-amber-300 dark:border-amber-500/45 bg-amber-50/90 dark:bg-amber-500/10 p-3.5 flex items-start gap-2.5"
                    >
                      <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <div className="space-y-1 text-xs">
                        <p className="font-semibold text-amber-900 dark:text-amber-200 tabular-nums">
                          {missingOAuthPlatforms.length} platform(s) missing OAuth Client ID/Secret · {missingAiProviders.length} AI provider key(s) unset
                        </p>
                        <p className="text-[11px] text-amber-800 dark:text-amber-300/90">
                          Click any environment variable below to copy its exact name, then add its value in AI Studio <strong>Settings → Secrets</strong> (&ldquo;Enter your environment variable to continue&rdquo;) or local <code className="font-mono">.env.local</code>.
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Health & Gemini Summary Cards */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
                    <div
                      className={`rounded-xl border p-3 space-y-1 ${
                        health?.geminiConfigured
                          ? 'border-slate-200 dark:border-slate-800'
                          : 'border-amber-300 dark:border-amber-500/45 bg-amber-50/50 dark:bg-amber-500/10'
                      }`}
                    >
                      <span className="text-slate-500 dark:text-slate-400">
                        Gemini API Key
                      </span>
                      <p className="font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        {health?.geminiConfigured ? (
                          <>
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                            <span>GEMINI_API_KEY Ready</span>
                          </>
                        ) : (
                          <>
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                            <span className="text-amber-800 dark:text-amber-200">
                              Missing GEMINI_API_KEY
                            </span>
                          </>
                        )}
                      </p>
                    </div>

                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3 space-y-1">
                      <span className="text-slate-500 dark:text-slate-400">
                        Server Runtime &amp; Queue
                      </span>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        {health?.ok ? 'Healthy (Node.js)' : 'Checking'} ·{' '}
                        {health?.queueLength ?? scheduledCount} queued
                      </p>
                    </div>
                  </div>

                  {/* Callback URI Copy Box */}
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

                  {/* Platform OAuth Credentials with Explicit Missing Indicators */}
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/70">
                    <div className="px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                      <span>Platform OAuth Credentials (10)</span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {platformMeta.filter((m) => m.oauthReady).length}/
                        {platformMeta.length || 10} ready
                      </span>
                    </div>
                    {visiblePlatformMeta.length === 0 ? (
                      <div className="px-3.5 py-4 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                        <CheckCircle2 className="h-4 w-4" />
                        <span>All 10 platform OAuth Client IDs and Secrets are configured.</span>
                      </div>
                    ) : (
                      visiblePlatformMeta.map((m) => {
                        const status = getPlatformCredentialStatus(m);
                        return (
                          <div
                            key={m.platform}
                            className={`px-3.5 py-2.5 space-y-1.5 text-xs ${
                              status.ready
                                ? ''
                                : 'bg-amber-50/45 dark:bg-amber-500/5'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-slate-900 dark:text-slate-100">
                                {m.platform}
                              </span>
                              {status.ready ? (
                                <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                  <span>{status.badgeText}</span>
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                                  <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                  <span>{status.badgeText}</span>
                                </span>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => copyText(m.clientIdEnv, m.clientIdEnv)}
                                title={`Copy ${m.clientIdEnv}`}
                                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                                  m.clientIdConfigured
                                    ? 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/60 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                                    : 'border-amber-300 dark:border-amber-500/45 bg-amber-100/70 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200'
                                }`}
                              >
                                {m.clientIdConfigured ? (
                                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                                ) : (
                                  <AlertTriangle className="h-3 w-3 shrink-0" />
                                )}
                                <span>
                                  {copiedKey === m.clientIdEnv
                                    ? 'Copied'
                                    : `${m.clientIdEnv}`}
                                </span>
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  copyText(m.clientSecretEnv, m.clientSecretEnv)
                                }
                                title={`Copy ${m.clientSecretEnv}`}
                                className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono text-[11px] transition-colors ${
                                  m.clientSecretConfigured
                                    ? 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50/60 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                                    : 'border-amber-300 dark:border-amber-500/45 bg-amber-100/70 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200'
                                }`}
                              >
                                {m.clientSecretConfigured ? (
                                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                                ) : (
                                  <AlertTriangle className="h-3 w-3 shrink-0" />
                                )}
                                <span>
                                  {copiedKey === m.clientSecretEnv
                                    ? 'Copied'
                                    : `${m.clientSecretEnv}`}
                                </span>
                              </button>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* AI Provider Keys with Missing Env Warnings */}
                  {uniqueProviders.length > 0 && (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800/70">
                      <div className="px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-slate-800 dark:text-slate-200">
                        <span>AI Provider API Keys</span>
                        <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {uniqueProviders.filter((p) => p.configured).length}/
                          {uniqueProviders.length} ready
                        </span>
                      </div>
                      {visibleProviders.length === 0 ? (
                        <div className="px-3.5 py-4 text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                          <CheckCircle2 className="h-4 w-4" />
                          <span>All AI provider keys are configured.</span>
                        </div>
                      ) : (
                        visibleProviders.map((prov) => (
                          <div
                            key={prov.envVar}
                            className={`px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs ${
                              prov.configured
                                ? ''
                                : 'bg-amber-50/45 dark:bg-amber-500/5'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                                {prov.envVar === 'GEMINI_API_KEY'
                                  ? 'Google Gemini (Free & Pro)'
                                  : prov.name}
                              </p>
                              <button
                                type="button"
                                onClick={() => copyText(prov.envVar, prov.envVar)}
                                className="inline-flex items-center gap-1 font-mono text-[11px] text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
                              >
                                <span>
                                  {copiedKey === prov.envVar
                                    ? 'Copied!'
                                    : prov.envVar}
                                </span>
                                <Copy className="h-2.5 w-2.5" />
                              </button>
                            </div>
                            {prov.configured ? (
                              <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                                <span>Key Ready</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 font-semibold text-amber-700 dark:text-amber-300 shrink-0">
                                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                <span>Missing Secret</span>
                              </span>
                            )}
                          </div>
                        ))
                      )}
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
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
