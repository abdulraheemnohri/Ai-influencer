'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  Ban,
  CheckCircle2,
  BookOpen,
  ChevronDown,
  ChevronUp,
  SlidersHorizontal,
  Lock,
  Server,
  Activity,
  Unplug,
  Zap,
  Webhook,
  Key,
  PlugZap,
} from 'lucide-react';
import type { PlatformPublishCapability } from '@/lib/platform-capabilities';
import type {
  AuthApprovalMode,
  AuthConnectionStatus,
  DirectConnectorMode,
  PlatformAuthRecord,
  SocialPlatform,
} from '@/lib/studio-types';

interface PlatformAuthPanelProps {
  platformAuths: PlatformAuthRecord[];
  onUpdateAuths: (next: PlatformAuthRecord[]) => void;
  adminToken: string;
  onAdminTokenChange: (value: string) => void;
}

interface DirectConnectorMeta {
  platform: SocialPlatform;
  mode: Exclude<DirectConnectorMode, 'oauth'>;
  accountHandle?: string;
  webhookUrl?: string;
  hasAccessToken: boolean;
  connectedAt: string;
}

interface ServerOAuthMeta {
  platform: SocialPlatform;
  publishCapability: PlatformPublishCapability;
  oauthReady: boolean;
  clientIdConfigured: boolean;
  clientSecretConfigured: boolean;
  clientIdEnv: string;
  clientSecretEnv: string;
  portalLabel: string;
  devPortal: string;
  setupSteps: string[];
  defaultScopes: string[];
  directConnector?: DirectConnectorMeta | null;
  serverSession?: {
    platform: SocialPlatform;
    accountHandle?: string;
    scopes: string[];
    connectedAt: string;
    hasAccessToken: boolean;
    hasRefreshToken: boolean;
  } | null;
}

interface AiProviderSecretMeta {
  id: string;
  name: string;
  tier: string;
  envVar: string;
  configured: boolean;
}

interface BackendApiEndpointMeta {
  method: string;
  path: string;
  category: string;
  description: string;
}

interface AuthSecurityConfigMeta {
  stateCookie: string;
  pkcePlatforms: string[];
  tokenBoundary: string;
}

interface PlatformVerificationResult {
  platform: SocialPlatform;
  oauthReady: boolean;
  directActive?: boolean;
  pkceSupported: boolean;
  checks: Array<{ name: string; passed: boolean; detail: string }>;
  verifiedAt: string;
}

type FilterView = 'all' | 'active' | 'direct_connected' | 'needs_setup';
type DirectDraftMode = 'local_bridge' | 'webhook' | 'direct_token';

export default function PlatformAuthPanel({
  platformAuths,
  onUpdateAuths,
  adminToken,
  onAdminTokenChange,
}: PlatformAuthPanelProps) {
  const adminAuthHeaders: Record<string, string> = adminToken ? { Authorization: `Bearer ${adminToken}` } : {};
  const [callbackUrl, setCallbackUrl] = useState('/api/auth/platforms/callback');
  const [originCallbackUrl, setOriginCallbackUrl] = useState('');
  const [serverMeta, setServerMeta] = useState<ServerOAuthMeta[]>([]);
  const [aiSecrets, setAiSecrets] = useState<AiProviderSecretMeta[]>([]);
  const [apiEndpoints, setApiEndpoints] = useState<BackendApiEndpointMeta[]>([]);
  const [authConfig, setAuthConfig] = useState<AuthSecurityConfigMeta | null>(
    null
  );
  const [healthStatus, setHealthStatus] = useState<string | null>(null);
  const [verifyingPlatform, setVerifyingPlatform] =
    useState<SocialPlatform | null>(null);
  const [verificationMap, setVerificationMap] = useState<
    Partial<Record<SocialPlatform, PlatformVerificationResult>>
  >({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [guideTab, setGuideTab] = useState<
    'platforms' | 'providers' | 'apis'
  >('platforms');
  const [expandedSteps, setExpandedSteps] = useState<Record<string, boolean>>({});
  const [filterView, setFilterView] = useState<FilterView>('all');
  const [oauthNotice, setOauthNotice] = useState<{
    type: 'info' | 'error';
    text: string;
  } | null>(null);
  const [connectingPlatform, setConnectingPlatform] =
    useState<SocialPlatform | null>(null);
  const [bulkConnecting, setBulkConnecting] = useState(false);
  const [globalWebhookUrl, setGlobalWebhookUrl] = useState('');

  // Per-platform OAuth-free connector editor states
  const [directModeMap, setDirectModeMap] = useState<
    Partial<Record<SocialPlatform, DirectDraftMode>>
  >({});
  const [webhookInputs, setWebhookInputs] = useState<
    Partial<Record<SocialPlatform, string>>
  >({});
  const [tokenInputs, setTokenInputs] = useState<
    Partial<Record<SocialPlatform, string>>
  >({});
  const [savingDirect, setSavingDirect] = useState<SocialPlatform | null>(null);

  const loadServerReadiness = useCallback(async () => {
    try {
      const [authRes, healthRes] = await Promise.all([
        fetch('/api/auth/platforms', { headers: adminToken ? { Authorization: `Bearer ${adminToken}` } : undefined }),
        fetch('/api/health'),
      ]);
      if (authRes.ok) {
        const data = (await authRes.json()) as {
          callbackUrl?: string;
          originCallbackUrl?: string;
          platforms?: ServerOAuthMeta[];
          aiProviderSecrets?: AiProviderSecretMeta[];
          apiEndpoints?: BackendApiEndpointMeta[];
          authConfig?: AuthSecurityConfigMeta;
        };
        if (data.callbackUrl) setCallbackUrl(data.callbackUrl);
        if (data.originCallbackUrl) {
          setOriginCallbackUrl(data.originCallbackUrl);
        }
        if (Array.isArray(data.platforms)) setServerMeta(data.platforms);
        if (Array.isArray(data.aiProviderSecrets)) {
          setAiSecrets(data.aiProviderSecrets);
        }
        if (Array.isArray(data.apiEndpoints)) {
          setApiEndpoints(data.apiEndpoints);
        }
        if (data.authConfig) {
          setAuthConfig(data.authConfig);
        }
      }
      if (healthRes.ok) {
        const h = (await healthRes.json()) as {
          ok?: boolean;
          configuredProviders?: number;
          totalProviders?: number;
          queueLength?: number;
          connectedOAuthCount?: number;
        };
        if (h.ok) {
          setHealthStatus(
            `Node Server Online · ${h.configuredProviders}/${h.totalProviders} AI Providers · ${h.queueLength} Queued`
          );
        }
      }
    } catch {
      // ignore network error on metadata load
    }
  }, [adminToken]);

  useEffect(() => {
    Promise.resolve().then(() => {
      loadServerReadiness();
    });
  }, [loadServerReadiness]);

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin || '';
      if (!origin.endsWith('.run.app') && !origin.includes('localhost')) {
        return;
      }
      if (event.data?.type === 'PLATFORM_OAUTH_SUCCESS') {
        const p = event.data.platform as SocialPlatform;
        const resolvedHandle =
          typeof event.data.accountHandle === 'string' &&
          event.data.accountHandle.trim()
            ? event.data.accountHandle.trim()
            : undefined;
        onUpdateAuths(
          platformAuths.map((item) =>
            item.platform === p
              ? {
                  ...item,
                  status: 'Connected (OAuth)',
                  connectorMode: 'oauth',
                  accountHandle: resolvedHandle || item.accountHandle,
                  lastVerifiedAt: new Date().toISOString().slice(0, 10),
                }
              : item
          )
        );
        setOauthNotice({
          type: 'info',
          text: `${p} OAuth authorization completed and verified.`,
        });
      } else if (event.data?.type === 'PLATFORM_OAUTH_ERROR') {
        setOauthNotice({
          type: 'error',
          text: event.data.error || 'OAuth authorization failed.',
        });
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onUpdateAuths, platformAuths]);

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

  const handleCopyAllMissingEnv = async () => {
    const missingLines: string[] = [];
    for (const meta of serverMeta) {
      if (!meta.clientIdConfigured) missingLines.push(`${meta.clientIdEnv}=""`);
      if (!meta.clientSecretConfigured) {
        missingLines.push(`${meta.clientSecretEnv}=""`);
      }
    }
    for (const provider of aiSecrets) {
      if (!provider.configured && provider.envVar !== 'GEMINI_API_KEY') {
        missingLines.push(`${provider.envVar}=""`);
      }
    }
    const textToCopy =
      missingLines.length > 0
        ? missingLines.join('\n')
        : '# All optional social OAuth and AI provider environment variables are configured.';
    await copyText('missing_all', textToCopy);
  };

  const statusFromDirectMode = (
    mode: DirectDraftMode
  ): AuthConnectionStatus => {
    if (mode === 'webhook') return 'Connected (Webhook)';
    if (mode === 'direct_token') return 'Connected (Direct)';
    return 'Connected (Local Bridge)';
  };

  const handleDirectConnect = async (
    auth: PlatformAuthRecord,
    overrideMode?: DirectDraftMode
  ) => {
    const mode: DirectDraftMode =
      overrideMode ||
      directModeMap[auth.platform] ||
      (auth.connectorMode && auth.connectorMode !== 'oauth'
        ? auth.connectorMode
        : 'local_bridge');

    const webhookUrl = (
      webhookInputs[auth.platform] ??
      auth.webhookUrl ??
      ''
    ).trim();
    const accessToken = (tokenInputs[auth.platform] ?? '').trim();

    setOauthNotice(null);
    setSavingDirect(auth.platform);

    try {
      const res = await fetch('/api/auth/platforms/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...adminAuthHeaders },
        body: JSON.stringify({
          platform: auth.platform,
          mode,
          accountHandle: auth.accountHandle,
          webhookUrl: mode === 'webhook' ? webhookUrl : undefined,
          accessToken: mode === 'direct_token' ? accessToken : undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setOauthNotice({
          type: 'error',
          text: data.error || `Failed to connect ${auth.platform} directly.`,
        });
        return;
      }

      const today = new Date().toISOString().slice(0, 10);
      updateRecord(auth.platform, {
        status: statusFromDirectMode(mode),
        connectorMode: mode,
        webhookUrl: mode === 'webhook' ? webhookUrl : auth.webhookUrl,
        allowWorkflowPublish: true,
        lastVerifiedAt: today,
      });

      if (mode === 'direct_token') {
        setTokenInputs((prev) => ({ ...prev, [auth.platform]: '' }));
      }

      await loadServerReadiness();
      setOauthNotice({
        type: 'info',
        text: `${auth.platform} connected without OAuth (${
          mode === 'webhook'
            ? 'Webhook Bridge'
            : mode === 'direct_token'
            ? 'Direct Token saved on server'
            : 'Self-Hosted Local Bridge'
        }).`,
      });
    } catch (err) {
      setOauthNotice({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Direct connector request failed.',
      });
    } finally {
      setSavingDirect(null);
    }
  };

  const handleBulkConnectAllDirect = async (mode: 'local_bridge' | 'webhook') => {
    if (mode === 'webhook' && !globalWebhookUrl.trim()) {
      setOauthNotice({
        type: 'error',
        text: 'Enter a valid Webhook URL (n8n / Make / Zapier) first, or use 1-Click Local Bridge.',
      });
      return;
    }

    setBulkConnecting(true);
    setOauthNotice(null);
    try {
      const allPlatforms = platformAuths.map((a) => a.platform);
      const res = await fetch('/api/auth/platforms/direct', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...adminAuthHeaders },
        body: JSON.stringify({
          platforms: allPlatforms,
          mode,
          webhookUrl: mode === 'webhook' ? globalWebhookUrl.trim() : undefined,
        }),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) {
        setOauthNotice({
          type: 'error',
          text: data.error || 'Bulk direct connection failed.',
        });
        return;
      }

      const today = new Date().toISOString().slice(0, 10);
      const nextStatus = statusFromDirectMode(mode);
      onUpdateAuths(
        platformAuths.map((item) => ({
          ...item,
          status: nextStatus,
          connectorMode: mode,
          webhookUrl:
            mode === 'webhook' ? globalWebhookUrl.trim() : item.webhookUrl,
          allowWorkflowPublish: true,
          lastVerifiedAt: today,
        }))
      );
      await loadServerReadiness();
      setOauthNotice({
        type: 'info',
        text: `All ${allPlatforms.length} social platforms connected without OAuth via ${
          mode === 'webhook' ? 'Webhook Bridge' : 'Self-Hosted Local Bridge'
        }.`,
      });
    } catch (err) {
      setOauthNotice({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'Bulk direct connect error.',
      });
    } finally {
      setBulkConnecting(false);
    }
  };

  const handleConnectOAuth = async (auth: PlatformAuthRecord) => {
    setOauthNotice(null);
    setConnectingPlatform(auth.platform);
    try {
      const scopeQuery =
        auth.scopes.length > 0
          ? `&scopes=${encodeURIComponent(auth.scopes.join(','))}`
          : '';
      const res = await fetch(
        `/api/auth/platforms/url?platform=${encodeURIComponent(auth.platform)}${scopeQuery}`,
        { headers: adminAuthHeaders }
      );
      const data = (await res.json()) as {
        url?: string;
        error?: string;
      };
      if (!res.ok || !data.url) {
        setOauthNotice({
          type: 'error',
          text:
            data.error ||
            `Optional OAuth secrets are not configured for ${auth.platform}. Use Local Bridge, Webhook, or Direct Token above instead (no OAuth required).`,
        });
        return;
      }

      const authWin = window.open(
        data.url,
        `oauth_${auth.platform}`,
        'width=620,height=740'
      );
      if (!authWin) {
        setOauthNotice({
          type: 'error',
          text: 'Popup was blocked by browser settings. Allow popups to complete OAuth.',
        });
      }
    } catch (err) {
      setOauthNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'OAuth initiation failed.',
      });
    } finally {
      setConnectingPlatform(null);
    }
  };

  const updateRecord = (
    platform: SocialPlatform,
    patch: Partial<PlatformAuthRecord>
  ) => {
    onUpdateAuths(
      platformAuths.map((item) =>
        item.platform === platform ? { ...item, ...patch } : item
      )
    );
  };

  const toggleScope = (platform: SocialPlatform, scope: string) => {
    const target = platformAuths.find((a) => a.platform === platform);
    if (!target) return;
    const exists = target.scopes.includes(scope);
    const nextScopes = exists
      ? target.scopes.filter((s) => s !== scope)
      : [...target.scopes, scope];
    if (nextScopes.length === 0) return;
    updateRecord(platform, { scopes: nextScopes });
  };

  const toggleSteps = (platform: SocialPlatform) => {
    setExpandedSteps((prev) => ({
      ...prev,
      [platform]: !prev[platform],
    }));
  };

  const handleVerifyPlatformConfig = async (auth: PlatformAuthRecord) => {
    setVerifyingPlatform(auth.platform);
    try {
      const res = await fetch('/api/auth/platforms/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...adminAuthHeaders },
        body: JSON.stringify({
          platform: auth.platform,
          authRecord: auth,
        }),
      });
      const data = (await res.json()) as PlatformVerificationResult;
      if (res.ok && data.checks) {
        setVerificationMap((prev) => ({
          ...prev,
          [auth.platform]: data,
        }));
      }
    } catch {
      // ignore network error
    } finally {
      setVerifyingPlatform(null);
    }
  };

  const handleDisconnectServerSession = async (platform: SocialPlatform) => {
    try {
      const res = await fetch(
        `/api/auth/platforms/verify?platform=${encodeURIComponent(platform)}`,
        { method: 'DELETE', headers: adminAuthHeaders }
      );
      if (res.ok) {
        updateRecord(platform, {
          status: 'Needs App Keys',
          connectorMode: undefined,
        });
        await loadServerReadiness();
        setOauthNotice({
          type: 'info',
          text: `Cleared server connector session for ${platform}.`,
        });
      }
    } catch {
      // ignore
    }
  };

  const isDirectConnected = (auth: PlatformAuthRecord) =>
    auth.status === 'Connected (Local Bridge)' ||
    auth.status === 'Connected (Webhook)' ||
    auth.status === 'Connected (Direct)';

  const authorizedCount = platformAuths.filter(
    (a) => a.status !== 'Revoked' && a.status !== 'Needs App Keys'
  ).length;
  const directConnectedCount = platformAuths.filter(isDirectConnected).length;
  const serverReadyCount = serverMeta.filter((m) => m.oauthReady).length;

  const filteredAuths = platformAuths.filter((auth) => {
    if (filterView === 'active') {
      return auth.status !== 'Revoked' && auth.status !== 'Needs App Keys';
    }
    if (filterView === 'direct_connected') {
      return isDirectConnected(auth);
    }
    if (filterView === 'needs_setup') {
      return auth.status === 'Needs App Keys' || auth.status === 'Revoked';
    }
    return true;
  });

  return (
    <div className="space-y-6">
      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0D1424]">
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Server admin token <span className="font-normal text-slate-500">(shared with Server Control Center)</span></label>
        <input type="password" autoComplete="off" value={adminToken} onChange={(event) => onAdminTokenChange(event.target.value)} placeholder="Enter PULSECRAFT_ADMIN_TOKEN" className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        <p className="mt-1.5 text-[11px] text-slate-500">Held in app memory for this session. Required to save server-owned platform permissions.</p>
      </section>
      {/* Header & OAuth-Free Quick Connector Bar */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Social Platform Connectors (OAuth-Free &amp; Direct Modes)
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Connect all 10 social platforms without creating developer portal OAuth apps. Use the 1-Click Self-Hosted Local Bridge, an automation Webhook URL (n8n / Make / Zapier), or a Direct API Token stored on your server.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs tabular-nums">
            <span className="font-medium text-emerald-700 dark:text-emerald-400">
              {authorizedCount}/{platformAuths.length} Active · {directConnectedCount} Direct (No OAuth)
            </span>
            <button
              type="button"
              onClick={() => setShowSetupGuide((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/75 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>
                {showSetupGuide
                  ? 'Hide Optional OAuth Guide'
                  : 'Optional: OAuth 2.0 Guide'}
              </span>
            </button>
            <button
              type="button"
              onClick={loadServerReadiness}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh Status</span>
            </button>
          </div>
        </div>

        {/* OAuth-Free Bulk Activation Panel */}
        <div className="rounded-xl border border-emerald-200/80 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-950/20 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <PlugZap className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                <span>Zero-OAuth Quick Connect (Personal Debian Server Mode)</span>
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Skip OAuth client IDs and callback URIs completely. Activate all 10 connectors instantly or route every scheduled post to a single Webhook bridge (n8n, Make, Zapier).
              </p>
            </div>
            <button
              type="button"
              disabled={bulkConnecting}
              onClick={() => handleBulkConnectAllDirect('local_bridge')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-white shadow-sm disabled:opacity-50 transition-colors"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>
                {bulkConnecting
                  ? 'Activating...'
                  : 'Connect All 10 Platforms (No OAuth)'}
              </span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-emerald-200/70 dark:border-emerald-500/20">
            <Webhook className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <input
              type="url"
              value={globalWebhookUrl}
              onChange={(e) => setGlobalWebhookUrl(e.target.value)}
              placeholder="Optional: Shared n8n / Make / Zapier Webhook URL (https://...)"
              className="flex-1 min-w-[240px] rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 placeholder-slate-400 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={bulkConnecting}
              onClick={() => handleBulkConnectAllDirect('webhook')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 dark:border-emerald-500/40 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 disabled:opacity-50"
            >
              <span>Apply Webhook to All 10</span>
            </button>
          </div>
        </div>

        {/* Optional Step-by-Step OAuth Guide (Hidden by Default) */}
        {showSetupGuide && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/75 p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Lock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <span>Optional OAuth 2.0 &amp; Server Environment Reference</span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  OAuth is completely optional. Only needed if you prefer official app-portal redirect flows over Direct Tokens, Webhooks, or Local Bridge.
                </p>
              </div>
              <button
                type="button"
                onClick={handleCopyAllMissingEnv}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {copiedKey === 'missing_all' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  {copiedKey === 'missing_all'
                    ? 'Copied Unset Env Names'
                    : 'Copy Unset Env List'}
                </span>
              </button>
            </div>

            {/* Callback URI Box */}
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  OAuth 2.0 Redirect / Callback URI (Only if using OAuth)
                </p>
                <p className="font-mono text-xs text-slate-700 dark:text-slate-300 break-all">
                  {callbackUrl}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText('callback_primary', callbackUrl)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {copiedKey === 'callback_primary' ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>
                  {copiedKey === 'callback_primary' ? 'Copied URI' : 'Copy URI'}
                </span>
              </button>
            </div>

            {originCallbackUrl && originCallbackUrl !== callbackUrl && (
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                    Browser Origin Callback URI:
                  </p>
                  <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400 break-all">
                    {originCallbackUrl}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => copyText('callback_origin', originCallbackUrl)}
                  className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300"
                >
                  {copiedKey === 'callback_origin' ? 'Copied' : 'Copy'}
                </button>
              </div>
            )}

            {/* Sub-tabs */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                <button
                  type="button"
                  onClick={() => setGuideTab('platforms')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    guideTab === 'platforms'
                      ? 'bg-slate-900 dark:bg-indigo-600 text-white'
                      : 'bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Optional OAuth Vars ({serverReadyCount}/10 Ready)
                </button>
                <button
                  type="button"
                  onClick={() => setGuideTab('providers')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    guideTab === 'providers'
                      ? 'bg-slate-900 dark:bg-indigo-600 text-white'
                      : 'bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  AI Provider Secrets (
                  {aiSecrets.filter((p) => p.configured).length}/
                  {aiSecrets.length} Ready)
                </button>
                <button
                  type="button"
                  onClick={() => setGuideTab('apis')}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors inline-flex items-center gap-1.5 ${
                    guideTab === 'apis'
                      ? 'bg-slate-900 dark:bg-indigo-600 text-white'
                      : 'bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Server className="h-3.5 w-3.5" />
                  <span>Backend Server APIs ({apiEndpoints.length})</span>
                </button>
              </div>

              {guideTab === 'platforms' ? (
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900/75 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Platform</th>
                        <th className="px-3 py-2 font-semibold">Client ID Env</th>
                        <th className="px-3 py-2 font-semibold">Client Secret Env</th>
                        <th className="px-3 py-2 font-semibold">Portal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {serverMeta.map((meta) => (
                        <tr key={meta.platform}>
                          <td className="px-3 py-2 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {meta.platform}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px]">
                            {meta.clientIdEnv}{' '}
                            <span
                              className={
                                meta.clientIdConfigured
                                  ? 'text-emerald-600'
                                  : 'text-slate-400'
                              }
                            >
                              ({meta.clientIdConfigured ? 'Set' : 'Optional'})
                            </span>
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px]">
                            {meta.clientSecretEnv}{' '}
                            <span
                              className={
                                meta.clientSecretConfigured
                                  ? 'text-emerald-600'
                                  : 'text-slate-400'
                              }
                            >
                              ({meta.clientSecretConfigured ? 'Set' : 'Optional'})
                            </span>
                          </td>
                          <td className="px-3 py-2 whitespace-nowrap">
                            <a
                              href={meta.devPortal}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline"
                            >
                              <span>{meta.portalLabel}</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : guideTab === 'providers' ? (
                <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424]">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900/75 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-3 py-2 font-semibold">AI Provider</th>
                        <th className="px-3 py-2 font-semibold">Tier</th>
                        <th className="px-3 py-2 font-semibold">Environment Variable</th>
                        <th className="px-3 py-2 font-semibold">Server Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {aiSecrets.map((p) => (
                        <tr key={p.id}>
                          <td className="px-3 py-2 font-medium text-slate-900 dark:text-slate-100">
                            {p.name}
                          </td>
                          <td className="px-3 py-2 text-slate-600 dark:text-slate-400">
                            {p.tier}
                          </td>
                          <td className="px-3 py-2 font-mono text-[11px]">
                            {p.envVar}
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`text-[11px] font-medium ${
                                p.configured
                                  ? 'text-emerald-700 dark:text-emerald-400'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {p.configured ? 'Configured' : 'Optional'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 text-xs">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 space-y-1">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        Token &amp; Session Isolation
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        {authConfig?.tokenBoundary ||
                          'Server-only session store (zero tokens exposed to browser)'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 space-y-1">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        Live Server Telemetry
                      </p>
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 tabular-nums">
                        {healthStatus || 'Checking /api/health...'}
                      </p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {oauthNotice && (
          <div
            className={`rounded-lg border px-4 py-3 text-xs ${
              oauthNotice.type === 'error'
                ? 'border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/15 text-amber-900 dark:text-amber-200'
                : 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900 dark:text-emerald-200'
            }`}
          >
            {oauthNotice.text}
          </div>
        )}

        {/* Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <SlidersHorizontal className="h-3.5 w-3.5 text-slate-400" />
            {(
              [
                { id: 'all', label: `All Platforms (${platformAuths.length})` },
                { id: 'active', label: `Active (${authorizedCount})` },
                {
                  id: 'direct_connected',
                  label: `OAuth-Free Connected (${directConnectedCount})`,
                },
                {
                  id: 'needs_setup',
                  label: `Inactive / Revoked (${
                    platformAuths.length - authorizedCount
                  })`,
                },
              ] as Array<{ id: FilterView; label: string }>
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterView(tab.id)}
                className={`rounded-lg px-2.5 py-1 font-medium transition-colors ${
                  filterView === tab.id
                    ? 'bg-slate-900 dark:bg-indigo-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800/80 text-slate-700 dark:text-slate-300 hover:bg-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* All 10 Platforms Connector Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filteredAuths.map((auth) => {
          const meta = serverMeta.find((m) => m.platform === auth.platform);
          const isRevoked = auth.status === 'Revoked';
          const availableScopes =
            auth.availableScopes && auth.availableScopes.length > 0
              ? auth.availableScopes
              : meta?.defaultScopes || auth.scopes;
          const stepsOpen = Boolean(expandedSteps[auth.platform]);
          const selectedDirectMode: DirectDraftMode =
            directModeMap[auth.platform] ||
            (auth.connectorMode && auth.connectorMode !== 'oauth'
              ? auth.connectorMode
              : 'local_bridge');
          const serverDirect = meta?.directConnector;

          const isConnected =
            isDirectConnected(auth) ||
            auth.status === 'Connected (OAuth)' ||
            auth.status === 'Delegated Workspace';

          return (
            <article
              key={auth.platform}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-5 space-y-4"
            >
              {/* Card Header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                    {auth.platform}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
                    Owner: {auth.roleOwner} · Updated {auth.lastVerifiedAt}
                  </p>
                  {meta?.publishCapability && (
                    <div className="mt-2 max-w-xl space-y-1">
                      <span className={`inline-flex rounded-full px-2 py-1 text-[10px] font-semibold ${meta.publishCapability.automated ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300'}`}>
                        {meta.publishCapability.label}
                      </span>
                      <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                        {meta.publishCapability.detail}
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-xs font-medium">
                  {isConnected ? (
                    <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      <span>{auth.status}</span>
                    </span>
                  ) : isRevoked ? (
                    <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400">
                      <Ban className="h-3.5 w-3.5" />
                      <span>Revoked</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-300">
                      <ShieldAlert className="h-3.5 w-3.5" />
                      <span>Not Connected</span>
                    </span>
                  )}
                </div>
              </div>

              {/* OAuth-Free Direct Connector Box */}
              <div className="rounded-lg border border-emerald-200/70 dark:border-emerald-500/25 bg-slate-50 dark:bg-slate-900/75 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                    <PlugZap className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Direct Connector (No OAuth Required)</span>
                  </span>
                  {serverDirect && (
                    <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                      Server Active ({serverDirect.mode.replace('_', ' ')})
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() =>
                      setDirectModeMap((prev) => ({
                        ...prev,
                        [auth.platform]: 'local_bridge',
                      }))
                    }
                    className={`rounded-md border px-2 py-1.5 font-medium flex items-center justify-center gap-1 transition-colors ${
                      selectedDirectMode === 'local_bridge'
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Zap className="h-3 w-3" />
                    <span>Local Bridge</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDirectModeMap((prev) => ({
                        ...prev,
                        [auth.platform]: 'webhook',
                      }))
                    }
                    className={`rounded-md border px-2 py-1.5 font-medium flex items-center justify-center gap-1 transition-colors ${
                      selectedDirectMode === 'webhook'
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Webhook className="h-3 w-3" />
                    <span>Webhook</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDirectModeMap((prev) => ({
                        ...prev,
                        [auth.platform]: 'direct_token',
                      }))
                    }
                    className={`rounded-md border px-2 py-1.5 font-medium flex items-center justify-center gap-1 transition-colors ${
                      selectedDirectMode === 'direct_token'
                        ? 'border-emerald-500 bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    <Key className="h-3 w-3" />
                    <span>Direct Token</span>
                  </button>
                </div>

                {selectedDirectMode === 'webhook' && (
                  <input
                    type="url"
                    value={
                      webhookInputs[auth.platform] ?? auth.webhookUrl ?? ''
                    }
                    onChange={(e) =>
                      setWebhookInputs((prev) => ({
                        ...prev,
                        [auth.platform]: e.target.value,
                      }))
                    }
                    placeholder={`https://your-n8n-or-make-webhook.example/hook/${auth.platform.toLowerCase()}`}
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1424] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                )}

                {selectedDirectMode === 'direct_token' && (
                  <input
                    type="password"
                    value={tokenInputs[auth.platform] ?? ''}
                    onChange={(e) =>
                      setTokenInputs((prev) => ({
                        ...prev,
                        [auth.platform]: e.target.value,
                      }))
                    }
                    placeholder={
                      serverDirect?.hasAccessToken
                        ? 'Direct Token saved on server (paste new token to replace)'
                        : `Paste ${auth.platform} Access / Page / Bot Token (stored server-side)`
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1424] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {selectedDirectMode === 'local_bridge'
                      ? 'Instant local automation without OAuth or developer keys.'
                      : selectedDirectMode === 'webhook'
                      ? 'Sends post JSON directly to your webhook endpoint.'
                      : 'Uses your direct Bearer/Page token without OAuth redirects.'}
                  </p>
                  <button
                    type="button"
                    disabled={savingDirect === auth.platform}
                    onClick={() => handleDirectConnect(auth, selectedDirectMode)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50 transition-colors"
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>
                      {savingDirect === auth.platform
                        ? 'Connecting...'
                        : 'Connect Without OAuth'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Handle, Role Owner, Approval Policy */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Account Handle
                  </label>
                  <input
                    type="text"
                    value={auth.accountHandle}
                    onChange={(e) =>
                      updateRecord(auth.platform, {
                        accountHandle: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Role Owner
                  </label>
                  <select
                    aria-label={`${auth.platform} role owner`}
                    value={auth.roleOwner}
                    onChange={(e) =>
                      updateRecord(auth.platform, {
                        roleOwner: e.target.value,
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    <option value="Creator Admin">Creator Admin</option>
                    <option value="Social Manager">Social Manager</option>
                    <option value="Agency Partner">Agency Partner</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Approval Policy
                  </label>
                  <select
                    aria-label={`${auth.platform} approval policy`}
                    value={auth.approvalMode}
                    onChange={(e) =>
                      updateRecord(auth.platform, {
                        approvalMode: e.target.value as AuthApprovalMode,
                      })
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    <option value="Require Approval">Require Approval</option>
                    <option value="Auto-Queue">Auto-Queue</option>
                    <option value="Read-Only Monitor">Read-Only Monitor</option>
                  </select>
                </div>
              </div>

              {/* Automation Switches & Rate Caps */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded-lg border border-slate-100 dark:border-slate-800/70 bg-slate-50/70 dark:bg-slate-900/75 p-3">
                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Workflow Publish
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateRecord(auth.platform, {
                        allowWorkflowPublish: !(auth.allowWorkflowPublish ?? true),
                      })
                    }
                    className={`w-full rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      (auth.allowWorkflowPublish ?? true)
                        ? 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {(auth.allowWorkflowPublish ?? true) ? 'Allowed' : 'Blocked'}
                  </button>
                </div>

                <div className="space-y-1">
                  <span className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Engagement Replies
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateRecord(auth.platform, {
                        allowEngagementReplies: !(
                          auth.allowEngagementReplies ?? true
                        ),
                      })
                    }
                    className={`w-full rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                      (auth.allowEngagementReplies ?? true)
                        ? 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300'
                        : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {(auth.allowEngagementReplies ?? true)
                      ? 'Allowed'
                      : 'Blocked'}
                  </button>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Max Posts / Day
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={auth.dailyPostCap ?? 4}
                    onChange={(e) =>
                      updateRecord(auth.platform, {
                        dailyPostCap: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Max Replies / Hr
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={200}
                    value={auth.hourlyReplyCap ?? 25}
                    onChange={(e) =>
                      updateRecord(auth.platform, {
                        hourlyReplyCap: Math.max(
                          1,
                          Number(e.target.value) || 1
                        ),
                      })
                    }
                    className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                </div>
              </div>

              {/* Scope Permissions */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Active Permissions ({auth.scopes.length}/{availableScopes.length})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {availableScopes.map((scope) => {
                    const active = auth.scopes.includes(scope);
                    return (
                      <button
                        key={scope}
                        type="button"
                        onClick={() => toggleScope(auth.platform, scope)}
                        className={`rounded-md border px-2 py-1 font-mono text-[11px] transition-colors ${
                          active
                            ? 'border-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-800 dark:text-indigo-300'
                            : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-500 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {scope}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional OAuth Steps Drawer */}
              {meta && stepsOpen && (
                <div className="rounded-lg border border-indigo-100 dark:border-indigo-500/25 bg-indigo-50/50 dark:bg-indigo-500/15 p-3 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Optional OAuth Guide ({meta.portalLabel})
                  </p>
                  <ol className="list-decimal pl-4 space-y-1 text-[11px] leading-relaxed">
                    {meta.setupSteps.map((step, i) => (
                      <li key={i}>{step}</li>
                    ))}
                  </ol>
                </div>
              )}

              {/* Server Verification Result */}
              {verificationMap[auth.platform] && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-3 space-y-1.5 text-[11px]">
                  <p className="font-semibold text-slate-800 dark:text-slate-200">
                    Connector Verification (
                    {verificationMap[auth.platform]!.verifiedAt.slice(11, 19)})
                  </p>
                  <div className="space-y-1">
                    {verificationMap[auth.platform]!.checks.map((chk) => (
                      <div
                        key={chk.name}
                        className="flex items-start justify-between gap-2"
                      >
                        <span className="font-medium text-slate-700 dark:text-slate-300">
                          {chk.name}
                        </span>
                        <span
                          className={
                            chk.passed
                              ? 'text-emerald-700 dark:text-emerald-400 text-right'
                              : 'text-amber-700 dark:text-amber-300 text-right'
                          }
                        >
                          {chk.detail}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Card Footer Actions */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/70">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={verifyingPlatform === auth.platform}
                    onClick={() => handleVerifyPlatformConfig(auth)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 disabled:opacity-50"
                  >
                    <Activity className="h-3.5 w-3.5 text-indigo-500" />
                    <span>
                      {verifyingPlatform === auth.platform
                        ? 'Verifying...'
                        : 'Verify Connector'}
                    </span>
                  </button>

                  {(meta?.serverSession?.hasAccessToken || serverDirect) && (
                    <button
                      type="button"
                      onClick={() =>
                        handleDisconnectServerSession(auth.platform)
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-red-600"
                    >
                      <Unplug className="h-3.5 w-3.5" />
                      <span>Disconnect</span>
                    </button>
                  )}

                  {isRevoked ? (
                    <button
                      type="button"
                      onClick={() =>
                        updateRecord(auth.platform, {
                          status: 'Connected (Local Bridge)',
                          connectorMode: 'local_bridge',
                          lastVerifiedAt: new Date().toISOString().slice(0, 10),
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Restore Direct</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        updateRecord(auth.platform, { status: 'Revoked' })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-red-700 hover:bg-slate-50 dark:hover:bg-slate-800/80"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      <span>Disable</span>
                    </button>
                  )}

                  {meta?.oauthReady && (
                    <button
                      type="button"
                      disabled={connectingPlatform === auth.platform}
                      onClick={() => handleConnectOAuth(auth)}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50/60 dark:bg-indigo-500/15 px-2.5 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 disabled:opacity-50 transition-colors"
                    >
                      <KeyRound className="h-3.5 w-3.5" />
                      <span>OAuth (Optional)</span>
                    </button>
                  )}

                  {meta && (
                    <button
                      type="button"
                      onClick={() => toggleSteps(auth.platform)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/80"
                    >
                      <span>OAuth Info</span>
                      {stepsOpen ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                </div>

                {meta?.devPortal && (
                  <a
                    href={meta.devPortal}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:underline"
                  >
                    <span>Portal</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
