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
} from 'lucide-react';
import type {
  AuthApprovalMode,
  PlatformAuthRecord,
  SocialPlatform,
} from '@/lib/studio-types';

interface PlatformAuthPanelProps {
  platformAuths: PlatformAuthRecord[];
  onUpdateAuths: (next: PlatformAuthRecord[]) => void;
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
  setupSteps: string[];
  defaultScopes: string[];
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
  pkceSupported: boolean;
  checks: Array<{ name: string; passed: boolean; detail: string }>;
  verifiedAt: string;
}

type FilterView = 'all' | 'active' | 'needs_keys' | 'server_ready';

export default function PlatformAuthPanel({
  platformAuths,
  onUpdateAuths,
}: PlatformAuthPanelProps) {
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
  const [showSetupGuide, setShowSetupGuide] = useState(true);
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

  const loadServerReadiness = useCallback(async () => {
    try {
      const [authRes, healthRes] = await Promise.all([
        fetch('/api/auth/platforms'),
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
            `Node Server Online · ${h.configuredProviders}/${h.totalProviders} AI Providers · ${h.queueLength} Queued · ${h.connectedOAuthCount} OAuth Sessions`
          );
        }
      }
    } catch {
      // ignore network error on metadata load
    }
  }, []);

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
        : '# All social OAuth and AI provider environment variables are already configured.';
    await copyText('missing_all', textToCopy);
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
        `/api/auth/platforms/url?platform=${encodeURIComponent(auth.platform)}${scopeQuery}`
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
            `Configure ${auth.platform} OAuth credentials in Settings → Secrets first.`,
        });
        setExpandedSteps((prev) => ({ ...prev, [auth.platform]: true }));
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
        headers: { 'Content-Type': 'application/json' },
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
        { method: 'DELETE' }
      );
      if (res.ok) {
        await loadServerReadiness();
        setOauthNotice({
          type: 'info',
          text: `Cleared server OAuth token session for ${platform}.`,
        });
      }
    } catch {
      // ignore
    }
  };

  const authorizedCount = platformAuths.filter(
    (a) => a.status !== 'Revoked' && a.status !== 'Needs App Keys'
  ).length;
  const serverReadyCount = serverMeta.filter((m) => m.oauthReady).length;

  const filteredAuths = platformAuths.filter((auth) => {
    if (filterView === 'active') {
      return auth.status !== 'Revoked' && auth.status !== 'Needs App Keys';
    }
    if (filterView === 'needs_keys') {
      return auth.status === 'Needs App Keys' || auth.status === 'Revoked';
    }
    if (filterView === 'server_ready') {
      return serverMeta.find((m) => m.platform === auth.platform)?.oauthReady;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Header & Callback Config */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Platform Authorization &amp; Settings Configuration
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure OAuth 2.0 secrets, granular API scopes, role ownership, approval modes, and rate caps for all 10 social platforms. Workflows and Engagement automation enforce these policies before executing.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 text-xs tabular-nums">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {authorizedCount}/{platformAuths.length} Active · {serverReadyCount}/10 OAuth Secrets Ready
            </span>
            <button
              type="button"
              onClick={() => setShowSetupGuide((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50 dark:bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>{showSetupGuide ? 'Hide Setup Guide' : 'Connect & Env Guide'}</span>
            </button>
            <button
              type="button"
              onClick={loadServerReadiness}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Recheck Secrets</span>
            </button>
          </div>
        </div>

        {/* Callback URI Box */}
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0">
              <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                OAuth 2.0 Redirect / Callback URI (Register in every Platform Developer Console)
              </p>
              <p className="font-mono text-xs text-slate-700 dark:text-slate-300 break-all">
                {callbackUrl}
              </p>
            </div>
            <button
              type="button"
              onClick={() => copyText('callback_primary', callbackUrl)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {copiedKey === 'callback_primary' ? (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>
                {copiedKey === 'callback_primary' ? 'Copied URI' : 'Copy Callback URI'}
              </span>
            </button>
          </div>

          {originCallbackUrl && originCallbackUrl !== callbackUrl && (
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0">
                <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                  Browser Origin Callback URI (add both if testing from another preview host):
                </p>
                <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400 break-all">
                  {originCallbackUrl}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText('callback_origin', originCallbackUrl)}
                className="inline-flex items-center gap-1 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                {copiedKey === 'callback_origin' ? (
                  <Check className="h-3 w-3 text-emerald-600" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                <span>{copiedKey === 'callback_origin' ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Step-by-Step Connect & Environment Variable Settings Guide */}
        {showSetupGuide && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/75 p-5 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Lock className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                  <span>How to Connect Platforms &amp; Enter Environment Variables</span>
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  Private client secrets are stored only on the server via <strong>Settings → Secrets</strong> (&ldquo;Enter your environment variable to continue&rdquo;) and are never pasted into browser inputs.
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

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">1. Open Developer Portal</p>
                <p className="text-slate-600 dark:text-slate-400">
                  Create an OAuth 2.0 Web App on the social platform&apos;s developer console using the links below.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">2. Register Callback URI</p>
                <p className="text-slate-600 dark:text-slate-400">
                  Paste the Callback URI above into the platform&apos;s Authorized Redirect URIs list and save.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">3. Enter Env Vars in Settings</p>
                <p className="text-slate-600 dark:text-slate-400">
                  Open <strong>Settings → Secrets</strong> in AI Studio and paste each variable name &amp; secret value below.
                </p>
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">4. Recheck &amp; Connect OAuth</p>
                <p className="text-slate-600 dark:text-slate-400">
                  Click <strong>Recheck Secrets</strong>, choose scopes &amp; caps on the platform card, then click <strong>Connect OAuth</strong>.
                </p>
              </div>
            </div>

            {/* Sub-tabs for Platform OAuth Vars vs AI Provider Vars vs Backend APIs */}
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
                  Social Platform OAuth Variables ({serverReadyCount}/10 Ready)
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
                  AI Provider Secrets ({aiSecrets.filter((p) => p.configured).length}/{aiSecrets.length} Ready)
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
                        <th className="px-3 py-2 font-semibold">Client ID Variable</th>
                        <th className="px-3 py-2 font-semibold">Client Secret Variable</th>
                        <th className="px-3 py-2 font-semibold">Portal</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {serverMeta.map((meta) => (
                        <tr key={meta.platform} className="hover:bg-slate-50 dark:hover:bg-slate-800/80/60">
                          <td className="px-3 py-2 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {meta.platform}
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              <code className="font-mono text-[11px] text-slate-800 dark:text-slate-200">
                                {meta.clientIdEnv}
                              </code>
                              <button
                                type="button"
                                onClick={() => copyText(meta.clientIdEnv, meta.clientIdEnv)}
                                className="text-slate-400 hover:text-slate-700"
                                title={`Copy ${meta.clientIdEnv}`}
                              >
                                {copiedKey === meta.clientIdEnv ? (
                                  <Check className="h-3 w-3 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                              <span
                                className={`text-[11px] font-medium ${
                                  meta.clientIdConfigured
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                {meta.clientIdConfigured ? 'Set' : 'Missing'}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              <code className="font-mono text-[11px] text-slate-800 dark:text-slate-200">
                                {meta.clientSecretEnv}
                              </code>
                              <button
                                type="button"
                                onClick={() =>
                                  copyText(meta.clientSecretEnv, meta.clientSecretEnv)
                                }
                                className="text-slate-400 hover:text-slate-700"
                                title={`Copy ${meta.clientSecretEnv}`}
                              >
                                {copiedKey === meta.clientSecretEnv ? (
                                  <Check className="h-3 w-3 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                              <span
                                className={`text-[11px] font-medium ${
                                  meta.clientSecretConfigured
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-amber-700 dark:text-amber-300'
                                }`}
                              >
                                {meta.clientSecretConfigured ? 'Set' : 'Missing'}
                              </span>
                            </div>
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
                        <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/80/60">
                          <td className="px-3 py-2 font-medium text-slate-900 dark:text-slate-100">
                            {p.name}
                          </td>
                          <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{p.tier}</td>
                          <td className="px-3 py-2">
                            <div className="flex items-center gap-2">
                              <code className="font-mono text-[11px] text-slate-800 dark:text-slate-200">
                                {p.envVar}
                              </code>
                              <button
                                type="button"
                                onClick={() => copyText(p.envVar, p.envVar)}
                                className="text-slate-400 hover:text-slate-700"
                                title={`Copy ${p.envVar}`}
                              >
                                {copiedKey === p.envVar ? (
                                  <Check className="h-3 w-3 text-emerald-600" />
                                ) : (
                                  <Copy className="h-3 w-3" />
                                )}
                              </button>
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`text-[11px] font-medium ${
                                p.configured ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {p.configured ? 'Configured' : 'Optional (Not Set)'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 space-y-1">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        OAuth State &amp; Cookie Policy
                      </p>
                      <p className="font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {authConfig?.stateCookie ||
                          'HttpOnly; Secure; SameSite=None; Partitioned'}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 space-y-1">
                      <p className="font-semibold text-slate-900 dark:text-slate-100">
                        PKCE &amp; Token Isolation
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">
                        {authConfig?.tokenBoundary ||
                          'Server-only session store · X S256 PKCE enabled'}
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

                  <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424]">
                    <table className="w-full text-left text-xs">
                      <thead className="bg-slate-50 dark:bg-slate-900/75 text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                        <tr>
                          <th className="px-3 py-2 font-semibold">Method</th>
                          <th className="px-3 py-2 font-semibold">Endpoint Path</th>
                          <th className="px-3 py-2 font-semibold">Module</th>
                          <th className="px-3 py-2 font-semibold">Purpose</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                        {apiEndpoints.map((ep) => (
                          <tr key={ep.path} className="hover:bg-slate-50 dark:hover:bg-slate-800/60">
                            <td className="px-3 py-2 font-mono text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 whitespace-nowrap">
                              {ep.method}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <code className="font-mono text-[11px] text-slate-900 dark:text-slate-100">
                                  {ep.path}
                                </code>
                                <button
                                  type="button"
                                  onClick={() => copyText(ep.path, ep.path)}
                                  className="text-slate-400 hover:text-slate-700"
                                  title={`Copy ${ep.path}`}
                                >
                                  {copiedKey === ep.path ? (
                                    <Check className="h-3 w-3 text-emerald-600" />
                                  ) : (
                                    <Copy className="h-3 w-3" />
                                  )}
                                </button>
                              </div>
                            </td>
                            <td className="px-3 py-2 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                              {ep.category}
                            </td>
                            <td className="px-3 py-2 text-slate-500 dark:text-slate-400">
                              {ep.description}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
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
                : 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-900'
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
                { id: 'active', label: `Authorized (${authorizedCount})` },
                {
                  id: 'needs_keys',
                  label: `Needs App Keys / Revoked (${platformAuths.length - authorizedCount})`,
                },
                {
                  id: 'server_ready',
                  label: `Server Secrets Ready (${serverReadyCount})`,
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

      {/* All 10 Platforms Authorization Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filteredAuths.map((auth) => {
          const meta = serverMeta.find((m) => m.platform === auth.platform);
          const isRevoked = auth.status === 'Revoked';
          const availableScopes =
            auth.availableScopes && auth.availableScopes.length > 0
              ? auth.availableScopes
              : meta?.defaultScopes || auth.scopes;
          const stepsOpen = Boolean(expandedSteps[auth.platform]);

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
                    Owner: {auth.roleOwner} · Verified {auth.lastVerifiedAt}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-medium">
                  {auth.status === 'Connected (OAuth)' ||
                  auth.status === 'Delegated Workspace' ? (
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
                      <span>{auth.status}</span>
                    </span>
                  )}
                </div>
              </div>

              {/* Handle, Role Owner, Approval Policy */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    Authorized Handle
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
                    {(auth.allowEngagementReplies ?? true) ? 'Allowed' : 'Blocked'}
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
                        hourlyReplyCap: Math.max(1, Number(e.target.value) || 1),
                      })
                    }
                    className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1 text-xs text-slate-900 dark:text-slate-100 tabular-nums"
                  />
                </div>
              </div>

              {/* Interactive Scope Permissions */}
              <div className="space-y-1.5">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Selected OAuth Scopes ({auth.scopes.length}/{availableScopes.length})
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
                            ? 'border-indigo-300 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-800'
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

              {/* Server Environment Variable Readiness */}
              {meta && (
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-700 dark:text-slate-300">
                      Settings → Secrets Status
                    </span>
                    <span
                      className={
                        meta.oauthReady
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-amber-700 dark:text-amber-300 font-medium'
                      }
                    >
                      {meta.oauthReady
                        ? 'Ready for Live OAuth'
                        : 'Enter variables in Settings → Secrets'}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
                    <span className="inline-flex items-center gap-1.5 font-mono text-slate-700 dark:text-slate-300">
                      <span
                        className={
                          meta.clientIdConfigured
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-300'
                        }
                      >
                        {meta.clientIdConfigured ? '●' : '○'}
                      </span>
                      <span>{meta.clientIdEnv}</span>
                      <button
                        type="button"
                        onClick={() => copyText(meta.clientIdEnv, meta.clientIdEnv)}
                        className="text-slate-400 hover:text-slate-700"
                        title={`Copy ${meta.clientIdEnv}`}
                      >
                        {copiedKey === meta.clientIdEnv ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-mono text-slate-700 dark:text-slate-300">
                      <span
                        className={
                          meta.clientSecretConfigured
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-amber-700 dark:text-amber-300'
                        }
                      >
                        {meta.clientSecretConfigured ? '●' : '○'}
                      </span>
                      <span>{meta.clientSecretEnv}</span>
                      <button
                        type="button"
                        onClick={() =>
                          copyText(meta.clientSecretEnv, meta.clientSecretEnv)
                        }
                        className="text-slate-400 hover:text-slate-700"
                        title={`Copy ${meta.clientSecretEnv}`}
                      >
                        {copiedKey === meta.clientSecretEnv ? (
                          <Check className="h-3 w-3 text-emerald-600" />
                        ) : (
                          <Copy className="h-3 w-3" />
                        )}
                      </button>
                    </span>
                  </div>
                </div>
              )}

              {/* Expandable Connect Instructions */}
              {meta && stepsOpen && (
                <div className="rounded-lg border border-indigo-100 dark:border-indigo-500/25 bg-indigo-50/50 dark:bg-indigo-500/15 p-3 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                  <p className="font-semibold text-slate-900 dark:text-slate-100">
                    Connect Guide ({meta.portalLabel})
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
                    Server Config Verification ({verificationMap[auth.platform]!.verifiedAt.slice(11, 19)})
                  </p>
                  <div className="space-y-1">
                    {verificationMap[auth.platform]!.checks.map((chk) => (
                      <div key={chk.name} className="flex items-start justify-between gap-2">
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
                    disabled={connectingPlatform === auth.platform}
                    onClick={() => handleConnectOAuth(auth)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    <span>Connect OAuth</span>
                  </button>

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
                        : 'Verify Config'}
                    </span>
                  </button>

                  {meta?.serverSession?.hasAccessToken && (
                    <button
                      type="button"
                      onClick={() => handleDisconnectServerSession(auth.platform)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-red-600"
                    >
                      <Unplug className="h-3.5 w-3.5" />
                      <span>Clear Session</span>
                    </button>
                  )}

                  {isRevoked ? (
                    <button
                      type="button"
                      onClick={() =>
                        updateRecord(auth.platform, {
                          status: 'Delegated Workspace',
                          lastVerifiedAt: new Date().toISOString().slice(0, 10),
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Restore Access</span>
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
                      <span>Revoke</span>
                    </button>
                  )}

                  {meta && (
                    <button
                      type="button"
                      onClick={() => toggleSteps(auth.platform)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/80"
                    >
                      <span>Setup Steps</span>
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
                    className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    <span>App Console</span>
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
