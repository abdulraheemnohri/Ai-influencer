import { resolveLinkedInApiVersion } from './linkedin-version';

export interface RuntimeSettingStatus {
  envVar: string;
  ownerLabel: string;
  tierOrRole: string;
  configured: boolean;
  statusLabel: string;
  statusTone: 'success' | 'warning' | 'neutral';
}

/**
 * Return safe environment metadata only. Never return token values, webhook
 * URLs, profile paths, state file paths, or arbitrary origin strings.
 */
export function getRuntimeSettingStatuses(
  env: NodeJS.ProcessEnv = process.env,
): RuntimeSettingStatus[] {
  const adminTokenConfigured = Boolean(env.PULSECRAFT_ADMIN_TOKEN?.trim());
  const workerEnabled = env.PULSECRAFT_SCHEDULER_WORKER_ENABLED === 'true';
  const browserEnabled = env.PULSECRAFT_BROWSER_AUTOMATION_ENABLED === 'true';
  const privateWebhookEnabled = env.PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK === 'true';
  const noOriginEnabled = env.PULSECRAFT_WS_ALLOW_NO_ORIGIN === 'true';
  const allowedOriginsConfigured = Boolean(env.PULSECRAFT_WS_ALLOWED_ORIGINS?.trim());
  const maxRaw = Number(env.PULSECRAFT_WS_MAX_CONNECTIONS || 4);
  const maxConnections = Number.isFinite(maxRaw)
    ? Math.max(1, Math.min(32, Math.floor(maxRaw)))
    : 4;
  const linkedinVersion = resolveLinkedInApiVersion(env.LINKEDIN_API_VERSION);
  const customDataFile = Boolean(env.PULSECRAFT_DATA_FILE?.trim());
  const customBrowserProfile = Boolean(env.PULSECRAFT_BROWSER_PROFILE_DIR?.trim());

  return [
    {
      envVar: 'PULSECRAFT_ADMIN_TOKEN',
      ownerLabel: 'Server Control Center',
      tierOrRole: 'Admin bearer token; value never returned to browser',
      configured: adminTokenConfigured,
      statusLabel: adminTokenConfigured ? 'Configured · value hidden' : 'Missing · required for server mutations',
      statusTone: adminTokenConfigured ? 'success' : 'warning',
    },
    {
      envVar: 'PULSECRAFT_SCHEDULER_WORKER_ENABLED',
      ownerLabel: 'Background scheduler',
      tierOrRole: 'Opt-in worker; enable on exactly one long-running server',
      configured: true,
      statusLabel: workerEnabled ? 'Enabled · single instance only' : 'Disabled · safe default',
      statusTone: workerEnabled ? 'warning' : 'neutral',
    },
    {
      envVar: 'PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK',
      ownerLabel: 'Webhook network policy',
      tierOrRole: 'Private LAN webhook exception; public targets still require HTTPS/443',
      configured: true,
      statusLabel: privateWebhookEnabled ? 'Enabled · private ranges only' : 'Disabled · public HTTPS only',
      statusTone: privateWebhookEnabled ? 'warning' : 'success',
    },
    {
      envVar: 'PULSECRAFT_WS_MAX_CONNECTIONS',
      ownerLabel: 'Live voice',
      tierOrRole: 'Effective concurrent session ceiling',
      configured: true,
      statusLabel: `${maxConnections} simultaneous sessions (allowed range 1–32)`,
      statusTone: 'neutral',
    },
    {
      envVar: 'PULSECRAFT_WS_ALLOWED_ORIGINS',
      ownerLabel: 'Live voice security',
      tierOrRole: 'Additional trusted browser origins; values hidden',
      configured: true,
      statusLabel: allowedOriginsConfigured ? 'Additional origins configured · values hidden' : 'APP_URL allowlist only',
      statusTone: 'neutral',
    },
    {
      envVar: 'PULSECRAFT_WS_ALLOW_NO_ORIGIN',
      ownerLabel: 'Live voice security',
      tierOrRole: 'Trusted native clients without a browser Origin header',
      configured: true,
      statusLabel: noOriginEnabled ? 'Enabled · admin ticket still required' : 'Disabled · safe default',
      statusTone: noOriginEnabled ? 'warning' : 'success',
    },
    {
      envVar: 'PULSECRAFT_BROWSER_AUTOMATION_ENABLED',
      ownerLabel: 'Creator-assisted browser',
      tierOrRole: 'Playwright local-browser capability',
      configured: true,
      statusLabel: browserEnabled ? 'Enabled by environment · policy switch also required' : 'Disabled · safe default',
      statusTone: browserEnabled ? 'warning' : 'neutral',
    },
    {
      envVar: 'PULSECRAFT_BROWSER_PROFILE_DIR',
      ownerLabel: 'Creator-assisted browser',
      tierOrRole: 'Persistent browser profile location; path hidden',
      configured: true,
      statusLabel: customBrowserProfile ? 'Custom profile directory set · path hidden' : 'Default OS user profile location',
      statusTone: 'neutral',
    },
    {
      envVar: 'PULSECRAFT_DATA_FILE',
      ownerLabel: 'Local persistence',
      tierOrRole: 'Scheduler state file; filesystem path hidden',
      configured: true,
      statusLabel: customDataFile ? 'Custom state file configured · path hidden' : 'Default data/scheduler-state.json',
      statusTone: 'neutral',
    },
    {
      envVar: 'LINKEDIN_API_VERSION',
      ownerLabel: 'LinkedIn Posts API',
      tierOrRole: 'Versioned Marketing API request header',
      configured: true,
      statusLabel: `Effective version ${linkedinVersion}`,
      statusTone: 'success',
    },
  ];
}
