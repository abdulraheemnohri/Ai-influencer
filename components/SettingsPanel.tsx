'use client';

import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Settings,
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  Search,
  Lock,
  Cpu,
  ShieldCheck,
  SlidersHorizontal,
  AlertTriangle,
  Download,
  Upload,
  Save,
  RotateCcw,
} from 'lucide-react';
import {
  PLATFORMS,
  type AiProviderId,
  type AiProviderInfo,
  type PlatformAuthRecord,
  type ProjectControlConfig,
  type SchedulerCadence,
  type SocialPlatform,
  type StudioTab,
} from '@/lib/studio-types';

interface SettingsPanelProps {
  platform: SocialPlatform;
  onChangePlatform: (platform: SocialPlatform) => void;
  brandVoice: string;
  onChangeBrandVoice: (voice: string) => void;
  defaultProviderId: AiProviderId;
  defaultModelId: string;
  onSelectDefaultProvider: (providerId: AiProviderId, modelId: string) => void;
  projectConfig: ProjectControlConfig;
  onUpdateProjectConfig: (patch: Partial<ProjectControlConfig>) => void;
  onExportProjectBackup: () => void;
  onImportProjectBackup: (file: File) => Promise<{ ok: boolean; message: string }>;
  onSyncServerState: () => Promise<{ ok: boolean; message: string }>;
  onResetWorkspaceDefaults: () => Promise<void>;
  platformAuths: PlatformAuthRecord[];
  adminToken: string;
  onJumpToTab: (tab: StudioTab) => void;
}

interface ServerOAuthMeta {
  platform: SocialPlatform;
  oauthReady: boolean;
  clientIdConfigured: boolean;
  clientSecretConfigured: boolean;
  clientIdEnv: string;
  clientSecretEnv: string;
  portalLabel: string;
  devPortal: string;
}

interface EnvChecklistRow {
  envVar: string;
  group: 'Social OAuth' | 'AI Provider' | 'Runtime';
  ownerLabel: string;
  tierOrRole: string;
  configured: boolean;
  statusLabel?: string;
  statusTone?: 'success' | 'warning' | 'neutral';
  portalUrl?: string;
  portalLabel?: string;
}

type EnvFilterTab = 'all' | 'oauth' | 'ai' | 'missing';

const PROVIDER_PORTALS: Record<string, { url: string; label: string }> = {
  'gemini-free': {
    url: 'https://aistudio.google.com/apikey',
    label: 'Google AI Studio',
  },
  'gemini-pro': {
    url: 'https://aistudio.google.com/apikey',
    label: 'Google AI Studio',
  },
  openai: {
    url: 'https://platform.openai.com/api-keys',
    label: 'OpenAI Platform',
  },
  anthropic: {
    url: 'https://console.anthropic.com/settings/keys',
    label: 'Anthropic Console',
  },
  groq: {
    url: 'https://console.groq.com/keys',
    label: 'Groq Console',
  },
  openrouter: {
    url: 'https://openrouter.ai/keys',
    label: 'OpenRouter Keys',
  },
  mistral: {
    url: 'https://console.mistral.ai/api-keys',
    label: 'Mistral Console',
  },
};

const TIMEZONES = [
  { id: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { id: 'America/New_York', label: 'Eastern Time (ET)' },
  { id: 'Europe/London', label: 'London (GMT/BST)' },
  { id: 'Asia/Dubai', label: 'Dubai (GST)' },
  { id: 'Asia/Karachi', label: 'Pakistan (PKT)' },
  { id: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { id: 'UTC', label: 'UTC' },
];

export default function SettingsPanel({
  platform,
  onChangePlatform,
  brandVoice,
  onChangeBrandVoice,
  defaultProviderId,
  defaultModelId,
  onSelectDefaultProvider,
  projectConfig,
  onUpdateProjectConfig,
  onExportProjectBackup,
  onImportProjectBackup,
  onSyncServerState,
  onResetWorkspaceDefaults,
  platformAuths,
  adminToken,
  onJumpToTab,
}: SettingsPanelProps) {
  const [callbackUrl, setCallbackUrl] = useState('/api/auth/platforms/callback');
  const [originCallbackUrl, setOriginCallbackUrl] = useState('');
  const [appUrlConfigured, setAppUrlConfigured] = useState(false);
  const [platformMeta, setPlatformMeta] = useState<ServerOAuthMeta[]>([]);
  const [runtimeSettings, setRuntimeSettings] = useState<Array<{ envVar: string; ownerLabel: string; tierOrRole: string; configured: boolean; statusLabel: string; statusTone: 'success' | 'warning' | 'neutral' }>>([]);
  const [providers, setProviders] = useState<AiProviderInfo[]>([]);
  const [loading, setLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [envFilter, setEnvFilter] = useState<EnvFilterTab>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [syncNotice, setSyncNotice] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const loadSettingsState = useCallback(async () => {
    setLoading(true);
    try {
      const [authRes, provRes] = await Promise.all([
        fetch('/api/auth/platforms', { headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : undefined }),
        fetch('/api/ai/providers'),
      ]);
      if (authRes.ok) {
        const authData = (await authRes.json()) as {
          callbackUrl?: string;
          originCallbackUrl?: string;
          appUrlConfigured?: boolean;
          platforms?: ServerOAuthMeta[];
          runtimeSettings?: Array<{ envVar: string; ownerLabel: string; tierOrRole: string; configured: boolean; statusLabel: string; statusTone: 'success' | 'warning' | 'neutral' }>;
        };
        if (authData.callbackUrl) setCallbackUrl(authData.callbackUrl);
        if (authData.originCallbackUrl) {
          setOriginCallbackUrl(authData.originCallbackUrl);
        }
        setAppUrlConfigured(Boolean(authData.appUrlConfigured));
        if (Array.isArray(authData.platforms)) {
          setPlatformMeta(authData.platforms);
        }
        if (Array.isArray(authData.runtimeSettings)) setRuntimeSettings(authData.runtimeSettings);
      }
      if (provRes.ok) {
        const provData = (await provRes.json()) as {
          providers?: AiProviderInfo[];
        };
        if (Array.isArray(provData.providers)) {
          setProviders(provData.providers);
        }
      }
    } catch {
      // ignore fetch errors
    } finally {
      setLoading(false);
    }
  }, [adminToken]);

  useEffect(() => {
    Promise.resolve().then(() => {
      loadSettingsState();
    });
  }, [loadSettingsState]);

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  // Build deduplicated list of all environment variables
  const envRows: EnvChecklistRow[] = [];
  const seenAiVars = new Set<string>();

  for (const prov of providers) {
    if (seenAiVars.has(prov.envVar)) continue;
    seenAiVars.add(prov.envVar);
    const portal = PROVIDER_PORTALS[prov.id];
    envRows.push({
      envVar: prov.envVar,
      group: 'AI Provider',
      ownerLabel:
        prov.envVar === 'GEMINI_API_KEY'
          ? 'Google Gemini (Free & Pro)'
          : prov.name,
      tierOrRole: prov.tier,
      configured: prov.configured,
      portalUrl: portal?.url,
      portalLabel: portal?.label,
    });
  }

  for (const meta of platformMeta) {
    envRows.push({
      envVar: meta.clientIdEnv,
      group: 'Social OAuth',
      ownerLabel: meta.platform,
      tierOrRole: 'OAuth Client ID',
      configured: meta.clientIdConfigured,
      portalUrl: meta.devPortal,
      portalLabel: meta.portalLabel,
    });
    envRows.push({
      envVar: meta.clientSecretEnv,
      group: 'Social OAuth',
      ownerLabel: meta.platform,
      tierOrRole: 'OAuth Client Secret',
      configured: meta.clientSecretConfigured,
      portalUrl: meta.devPortal,
      portalLabel: meta.portalLabel,
    });
  }

  for (const setting of runtimeSettings) {
    envRows.push({
      envVar: setting.envVar,
      group: 'Runtime',
      ownerLabel: setting.ownerLabel,
      tierOrRole: setting.tierOrRole,
      configured: setting.configured,
      statusLabel: setting.statusLabel,
      statusTone: setting.statusTone,
    });
  }

  envRows.push({
    envVar: 'APP_URL',
    group: 'Runtime',
    ownerLabel: 'Cloud Run / Preview Host',
    tierOrRole: 'OAuth Callback Origin',
    configured: appUrlConfigured,
    statusLabel: appUrlConfigured ? 'Configured' : 'Falls back to the active request origin',
    statusTone: appUrlConfigured ? 'success' : 'neutral',
  });

  const configuredCount = envRows.filter((r) => r.configured).length;
  const oauthReadyCount = platformMeta.filter((m) => m.oauthReady).length;
  const activeAuthCount = platformAuths.filter(
    (a) => a.status !== 'Revoked' && a.status !== 'Needs App Keys'
  ).length;

  const filteredRows = envRows.filter((row) => {
    if (envFilter === 'oauth' && row.group !== 'Social OAuth') return false;
    if (envFilter === 'ai' && row.group !== 'AI Provider') return false;
    if (envFilter === 'missing' && row.configured) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay =
        `${row.envVar} ${row.ownerLabel} ${row.tierOrRole} ${row.group}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const handleCopyEnvTemplate = async (onlyMissing: boolean) => {
    const lines = envRows
      .filter((r) => (!onlyMissing || !r.configured) && r.envVar !== 'APP_URL')
      .map((r) => `${r.envVar}=""`);
    const payload =
      lines.length > 0
        ? lines.join('\n')
        : '# All environment variables are configured on the server.';
    await copyText(onlyMissing ? 'copy_missing' : 'copy_all', payload);
  };

  const selectedProviderObj = providers.find((p) => p.id === defaultProviderId);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-4 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Settings className="h-5 w-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>Studio Settings &amp; Environment Configuration</span>
            </h1>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Manage your creator preferences, OAuth callback URLs, and server-side Secrets readiness across all 10 social platforms and AI providers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs tabular-nums">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {configuredCount}/{envRows.length} Env Vars Ready · {oauthReadyCount}/10 OAuth Pairs · {activeAuthCount}/10 Channels
            </span>
            <button
              type="button"
              onClick={loadSettingsState}
              disabled={loading}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3.5 py-2 sm:py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
              />
              <span>Recheck Secrets</span>
            </button>
          </div>
        </div>

        {/* Security Notice & AI Studio Settings > Secrets Instructions */}
        <div className="rounded-xl border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50/60 dark:bg-indigo-500/15 p-4 space-y-3">
          <div className="flex items-start gap-2.5">
            <Lock className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs text-slate-700 dark:text-slate-300">
              <p className="font-semibold text-slate-900 dark:text-slate-100">
                Add Secrets in AI Studio: Settings → Secrets (&ldquo;Enter your environment variable to continue&rdquo;)
              </p>
              <p className="leading-relaxed">
                For security, API keys and OAuth client secrets are never entered or stored in browser fields. Copy any variable name below, open <strong>Settings → Secrets</strong> in AI Studio to enter its value, then click <strong>Recheck Secrets</strong> to verify live server detection.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-0.5">
                <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  OAuth Redirect / Callback URI
                </p>
                <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400 truncate">
                  {callbackUrl}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText('settings_cb', callbackUrl)}
                className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
              >
                {copiedKey === 'settings_cb' ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span>{copiedKey === 'settings_cb' ? 'Copied' : 'Copy URI'}</span>
              </button>
            </div>

            {originCallbackUrl && originCallbackUrl !== callbackUrl ? (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    Active Browser Origin Callback URI
                  </p>
                  <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400 truncate">
                    {originCallbackUrl}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('settings_origin_cb', originCallbackUrl)}
                  className="min-h-[38px] sm:min-h-0 inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                >
                  {copiedKey === 'settings_origin_cb' ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>
                    {copiedKey === 'settings_origin_cb' ? 'Copied' : 'Copy URI'}
                  </span>
                </button>
              </div>
            ) : (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-slate-600 dark:text-slate-400">
                  Manage scopes, handles, and OAuth connections per channel:
                </span>
                <button
                  type="button"
                  onClick={() => onJumpToTab('auth')}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-900 dark:bg-indigo-600 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-slate-800 dark:hover:bg-indigo-500"
                >
                  <KeyRound className="h-3 w-3" />
                  <span>Open Platform Auth</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Complete Project Control, Guardrails & Backup */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-slate-600 dark:text-slate-400" />
              <span>Project Control, Guardrails &amp; Data Management</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Persisted in browser localStorage and synced to <code className="font-mono">/api/settings</code> on the backend server.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onJumpToTab('providers')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
          >
            <Cpu className="h-3.5 w-3.5" />
            <span>Open AI Provider Sandbox</span>
          </button>
        </div>

        {syncNotice && (
          <div className="rounded-lg border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50 dark:bg-indigo-500/15 px-3 py-2 text-xs text-indigo-800 dark:text-indigo-200">
            {syncNotice}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <label
              htmlFor="settings-workspace-name"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Workspace Name
            </label>
            <input
              id="settings-workspace-name"
              type="text"
              value={projectConfig.workspaceName}
              onChange={(e) =>
                onUpdateProjectConfig({ workspaceName: e.target.value })
              }
              className="w-full min-h-[42px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-creator-handle"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Creator Handle
            </label>
            <input
              id="settings-creator-handle"
              type="text"
              value={projectConfig.creatorHandle}
              onChange={(e) =>
                onUpdateProjectConfig({ creatorHandle: e.target.value })
              }
              className="w-full min-h-[42px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-brand-voice"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Established Brand Voice
            </label>
            <input
              id="settings-brand-voice"
              type="text"
              value={brandVoice}
              onChange={(e) => onChangeBrandVoice(e.target.value)}
              className="w-full min-h-[42px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-platform"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Default Active Platform
            </label>
            <select
              id="settings-platform"
              value={platform}
              onChange={(e) => onChangePlatform(e.target.value as SocialPlatform)}
              className="w-full min-h-[42px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-timezone"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Default Scheduler Timezone &amp; Cadence
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                id="settings-timezone"
                value={projectConfig.timezone}
                onChange={(e) =>
                  onUpdateProjectConfig({ timezone: e.target.value })
                }
                className="min-h-[42px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                {TIMEZONES.map((tz) => (
                  <option key={tz.id} value={tz.id}>
                    {tz.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Default posting cadence"
                value={projectConfig.cadence}
                onChange={(e) =>
                  onUpdateProjectConfig({
                    cadence: e.target.value as SchedulerCadence,
                  })
                }
                className="min-h-[42px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <option value="prime">Prime Windows</option>
                <option value="balanced">Balanced Daily</option>
                <option value="high">High-Frequency</option>
              </select>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="settings-provider"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Default Workflow AI Provider &amp; Model
            </label>
            <div className="grid grid-cols-2 gap-2">
              <select
                id="settings-provider"
                value={defaultProviderId}
                onChange={(e) => {
                  const id = e.target.value as AiProviderId;
                  const match = providers.find((p) => p.id === id);
                  onSelectDefaultProvider(
                    id,
                    match?.defaultModel || defaultModelId
                  );
                }}
                className="min-h-[42px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                {providers.length > 0 ? (
                  providers.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))
                ) : (
                  <option value="gemini-free">Google Gemini (Free Tier)</option>
                )}
              </select>

              <select
                aria-label="Default workflow model"
                value={defaultModelId}
                onChange={(e) =>
                  onSelectDefaultProvider(defaultProviderId, e.target.value)
                }
                className="min-h-[42px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                {selectedProviderObj ? (
                  selectedProviderObj.models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.label}
                    </option>
                  ))
                ) : (
                  <option value={defaultModelId}>{defaultModelId}</option>
                )}
              </select>
            </div>
          </div>
        </div>

        {/* Guardrail Checkboxes */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-1">
          {(
            [
              {
                key: 'autoFlagCollisions',
                label: 'Auto-Flag Schedule Collisions',
              },
              {
                key: 'requireDecisionGate',
                label: 'Require Decision 1 Readiness Gate',
              },
              {
                key: 'enforceDailyCaps',
                label: 'Enforce Platform Daily Caps',
              },
              {
                key: 'autoSuggestHashtags',
                label: 'Auto-Suggest Hashtags on Queue',
              },
            ] as Array<{ key: keyof ProjectControlConfig; label: string }>
          ).map((flag) => (
            <label
              key={flag.key}
              className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3 py-2.5 cursor-pointer"
            >
              <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                {flag.label}
              </span>
              <input
                type="checkbox"
                checked={Boolean(projectConfig[flag.key])}
                onChange={(e) =>
                  onUpdateProjectConfig({ [flag.key]: e.target.checked })
                }
                className="h-4 w-4 accent-indigo-600 rounded"
              />
            </label>
          ))}
        </div>

        {/* Project Backup, Import, Server Sync, Reset */}
        <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={syncing}
              onClick={async () => {
                setSyncing(true);
                const res = await onSyncServerState();
                setSyncNotice(res.message);
                setSyncing(false);
                setTimeout(() => setSyncNotice(null), 3000);
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{syncing ? 'Syncing...' : 'Sync Project to Server'}</span>
            </button>

            <button
              type="button"
              onClick={onExportProjectBackup}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Project Backup (.json)</span>
            </button>

            <input
              ref={importInputRef}
              type="file"
              accept="application/json,.json"
              onChange={async (e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (!file) return;
                const res = await onImportProjectBackup(file);
                setSyncNotice(res.message);
                setTimeout(() => setSyncNotice(null), 3200);
              }}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => importInputRef.current?.click()}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Import Backup (.json)</span>
            </button>
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-red-200 dark:border-red-500/35 px-3.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Workspace Defaults</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={async () => {
                  await onResetWorkspaceDefaults();
                  setConfirmReset(false);
                  setSyncNotice('Workspace & settings restored to defaults.');
                  setTimeout(() => setSyncNotice(null), 2800);
                }}
                className="min-h-[38px] rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
              >
                Confirm Reset
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Complete Environment Variables & Secrets Registry */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-4 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              <span>Environment Variables Registry (All Social OAuth &amp; AI Keys)</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Copy any variable name into AI Studio → Settings → Secrets (&ldquo;Enter your environment variable to continue&rdquo;).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleCopyEnvTemplate(true)}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
            >
              {copiedKey === 'copy_missing' ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>
                {copiedKey === 'copy_missing'
                  ? 'Copied Unset Vars'
                  : 'Copy Missing Vars'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => handleCopyEnvTemplate(false)}
              className="min-h-[40px] sm:min-h-0 inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-indigo-500"
            >
              {copiedKey === 'copy_all' ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>
                {copiedKey === 'copy_all' ? 'Copied All 26 Vars' : 'Copy All Vars'}
              </span>
            </button>
          </div>
        </div>

        {/* Filter & Search Bar */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 overflow-x-auto">
            {(
              [
                { id: 'all', label: `All (${envRows.length})` },
                {
                  id: 'oauth',
                  label: `Social OAuth (${envRows.filter((r) => r.group === 'Social OAuth').length})`,
                },
                {
                  id: 'ai',
                  label: `AI Providers (${envRows.filter((r) => r.group === 'AI Provider').length})`,
                },
                {
                  id: 'missing',
                  label: `Missing (${envRows.filter((r) => !r.configured).length})`,
                },
              ] as Array<{ id: EnvFilterTab; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setEnvFilter(tab.id)}
                className={`min-h-[36px] sm:min-h-0 px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  envFilter === tab.id
                    ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Filter variable name or platform..."
              className="w-full min-h-[40px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {/* Desktop Table & Mobile Adaptive List */}
        <div className="hidden md:block overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 dark:bg-slate-900/75 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th className="px-3.5 py-2.5 font-semibold">Variable Name</th>
                <th className="px-3.5 py-2.5 font-semibold">Platform / Provider</th>
                <th className="px-3.5 py-2.5 font-semibold">Category</th>
                <th className="px-3.5 py-2.5 font-semibold">Server Status</th>
                <th className="px-3.5 py-2.5 font-semibold">Console</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
              {filteredRows.map((row) => (
                <tr key={row.envVar} className="hover:bg-slate-50 dark:hover:bg-slate-800/80/70">
                  <td className="px-3.5 py-2.5">
                    <div className="flex items-center gap-2">
                      <code className="font-mono text-[11px] font-medium text-slate-900 dark:text-slate-100">
                        {row.envVar}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyText(row.envVar, row.envVar)}
                        className="text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 p-1 rounded"
                        title={`Copy ${row.envVar}`}
                      >
                        {copiedKey === row.envVar ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-800 dark:text-slate-200 font-medium">
                    {row.ownerLabel}
                  </td>
                  <td className="px-3.5 py-2.5 text-slate-500 dark:text-slate-400">
                    {row.group} · {row.tierOrRole}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span className={`inline-flex items-center gap-1 font-medium ${
                      row.statusTone === 'warning' || (!row.statusTone && !row.configured)
                        ? 'text-amber-700 dark:text-amber-300'
                        : row.statusTone === 'neutral'
                          ? 'text-slate-500 dark:text-slate-400'
                          : 'text-emerald-700 dark:text-emerald-400'
                    }`}>
                      {!row.configured && <AlertTriangle className="h-3.5 w-3.5 shrink-0" />}
                      {row.statusLabel || (row.configured ? 'Configured' : 'Missing in Settings → Secrets')}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5">
                    {row.portalUrl ? (
                      <a
                        href={row.portalUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline whitespace-nowrap"
                      >
                        <span>{row.portalLabel}</span>
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile / Android Adaptive Cards */}
        <div className="md:hidden space-y-2.5">
          {filteredRows.map((row) => (
            <div
              key={row.envVar}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/75 p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <code className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100 break-all">
                  {row.envVar}
                </code>
                <button
                  type="button"
                  onClick={() => copyText(row.envVar, row.envVar)}
                  className="min-h-[38px] inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 shrink-0"
                >
                  {copiedKey === row.envVar ? (
                    <Check className="h-3 w-3 text-emerald-600" />
                  ) : (
                    <Copy className="h-3 w-3" />
                  )}
                  <span>{copiedKey === row.envVar ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                <span className="font-medium text-slate-800 dark:text-slate-200">{row.ownerLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{row.tierOrRole}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-medium ${
                    row.statusTone === 'warning' || (!row.statusTone && !row.configured)
                      ? 'text-amber-700 dark:text-amber-300'
                      : row.statusTone === 'neutral'
                        ? 'text-slate-500 dark:text-slate-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {row.statusLabel || (row.configured ? 'Configured' : 'Missing')}
                </span>
              </div>
              {row.portalUrl && (
                <a
                  href={row.portalUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  <span>Open {row.portalLabel}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
