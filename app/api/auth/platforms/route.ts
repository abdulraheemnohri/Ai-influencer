import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import { BACKEND_API_CATALOG } from '@/app/api/health/route';
import { getAiProvidersCatalog } from '@/lib/ai-providers';
import { PLATFORM_PUBLISH_CAPABILITIES } from '@/lib/platform-capabilities';
import { getRuntimeSettingStatuses } from '@/lib/runtime-settings';
import { sanitizePlatformAuths } from '@/lib/platform-policy';
import {
  getEffectivePlatformAuths,
  getServerPlatformAuths,
  listSanitizedDirectConnectors,
  listSanitizedOAuthSessions,
  setServerPlatformAuths,
} from '@/lib/server-store';
import {
  DEFAULT_PLATFORM_AUTHS,
  PLATFORMS,
  type SocialPlatform,
} from '@/lib/studio-types';

interface PlatformOAuthMetaSpec {
  clientIdEnv: string;
  clientSecretEnv: string;
  portalLabel: string;
  devPortal: string;
  setupSteps: string[];
}

const PLATFORM_OAUTH_ENV: Record<SocialPlatform, PlatformOAuthMetaSpec> = {
  Instagram: {
    clientIdEnv: 'INSTAGRAM_CLIENT_ID',
    clientSecretEnv: 'INSTAGRAM_CLIENT_SECRET',
    portalLabel: 'Meta for Developers (Instagram API)',
    devPortal: 'https://developers.facebook.com/apps/',
    setupSteps: [
      'Create a Meta App (Business type) and add the Instagram API with Instagram Login product.',
      'Under Instagram API → Business Login Settings, paste the Callback URI above into Valid OAuth Redirect URIs.',
      'Copy Instagram App ID & Instagram App Secret into Settings → Secrets as INSTAGRAM_CLIENT_ID and INSTAGRAM_CLIENT_SECRET.',
    ],
  },
  TikTok: {
    clientIdEnv: 'TIKTOK_CLIENT_KEY',
    clientSecretEnv: 'TIKTOK_CLIENT_SECRET',
    portalLabel: 'TikTok for Developers',
    devPortal: 'https://developers.tiktok.com/apps/',
    setupSteps: [
      'Create an app in TikTok for Developers and enable Login Kit + Content Posting API.',
      'Add the Callback URI above under Web Redirect URI and save changes.',
      'Copy Client Key & Client Secret into Settings → Secrets as TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET.',
    ],
  },
  YouTube: {
    clientIdEnv: 'YOUTUBE_CLIENT_ID',
    clientSecretEnv: 'YOUTUBE_CLIENT_SECRET',
    portalLabel: 'Google Cloud Console (YouTube Data API v3)',
    devPortal: 'https://console.cloud.google.com/apis/credentials',
    setupSteps: [
      'Enable YouTube Data API v3 in Google Cloud Console and configure the OAuth consent screen.',
      'Create an OAuth 2.0 Client ID (Web application) and add the Callback URI above as an Authorized redirect URI.',
      'Copy Client ID & Client Secret into Settings → Secrets as YOUTUBE_CLIENT_ID and YOUTUBE_CLIENT_SECRET.',
    ],
  },
  X: {
    clientIdEnv: 'X_CLIENT_ID',
    clientSecretEnv: 'X_CLIENT_SECRET',
    portalLabel: 'X Developer Portal',
    devPortal: 'https://developer.x.com/en/portal/dashboard',
    setupSteps: [
      'Open your X Project App → User authentication settings and enable OAuth 2.0 (Web App, Automated App or Bot).',
      'Paste the Callback URI above into Callback URI / Redirect URL and set Type of App to Confidential client.',
      'Copy OAuth 2.0 Client ID & Client Secret into Settings → Secrets as X_CLIENT_ID and X_CLIENT_SECRET.',
    ],
  },
  LinkedIn: {
    clientIdEnv: 'LINKEDIN_CLIENT_ID',
    clientSecretEnv: 'LINKEDIN_CLIENT_SECRET',
    portalLabel: 'LinkedIn Developer Portal',
    devPortal: 'https://www.linkedin.com/developers/apps',
    setupSteps: [
      'Create a LinkedIn App and request "Share on LinkedIn" + "Sign In with LinkedIn using OpenID Connect" products.',
      'Open the Auth tab and add the Callback URI above under Authorized redirect URLs for your app.',
      'Copy Client ID & Primary Client Secret into Settings → Secrets as LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET.',
    ],
  },
  Facebook: {
    clientIdEnv: 'FACEBOOK_APP_ID',
    clientSecretEnv: 'FACEBOOK_APP_SECRET',
    portalLabel: 'Meta for Developers (Facebook Login)',
    devPortal: 'https://developers.facebook.com/apps/',
    setupSteps: [
      'Create a Meta App, add Facebook Login for Business, and enable pages_manage_posts & pages_read_engagement.',
      'In Facebook Login → Settings, paste the Callback URI above into Valid OAuth Redirect URIs.',
      'Copy App ID & App Secret into Settings → Secrets as FACEBOOK_APP_ID and FACEBOOK_APP_SECRET.',
    ],
  },
  Threads: {
    clientIdEnv: 'THREADS_APP_ID',
    clientSecretEnv: 'THREADS_APP_SECRET',
    portalLabel: 'Meta for Developers (Threads API)',
    devPortal: 'https://developers.facebook.com/apps/',
    setupSteps: [
      'Create a Meta App with the Threads API use case enabled.',
      'Open Threads API → Settings and register the Callback URI above in Redirect Callback URLs.',
      'Copy Threads App ID & Threads App Secret into Settings → Secrets as THREADS_APP_ID and THREADS_APP_SECRET.',
    ],
  },
  Pinterest: {
    clientIdEnv: 'PINTEREST_APP_ID',
    clientSecretEnv: 'PINTEREST_APP_SECRET',
    portalLabel: 'Pinterest Developers',
    devPortal: 'https://developers.pinterest.com/apps/',
    setupSteps: [
      'Create a Pinterest App in the developer portal and request Standard or Trial access.',
      'Add the Callback URI above in Redirect link settings.',
      'Copy App ID & App secret key into Settings → Secrets as PINTEREST_APP_ID and PINTEREST_APP_SECRET.',
    ],
  },
  Snapchat: {
    clientIdEnv: 'SNAPCHAT_CLIENT_ID',
    clientSecretEnv: 'SNAPCHAT_CLIENT_SECRET',
    portalLabel: 'Snap Kit / Snapchat Marketing Portal',
    devPortal: 'https://kit.snapchat.com/manage/',
    setupSteps: [
      'Register an app in Snap Kit / Snapchat Business and enable OAuth 2.0 Web Flow.',
      'Add the Callback URI above to Redirect URIs in your Snap app configuration.',
      'Copy OAuth2 Client ID & Client Secret into Settings → Secrets as SNAPCHAT_CLIENT_ID and SNAPCHAT_CLIENT_SECRET.',
    ],
  },
  Reddit: {
    clientIdEnv: 'REDDIT_CLIENT_ID',
    clientSecretEnv: 'REDDIT_CLIENT_SECRET',
    portalLabel: 'Reddit App Preferences',
    devPortal: 'https://www.reddit.com/prefs/apps',
    setupSteps: [
      'Click "create another app..." on reddit.com/prefs/apps and select "web app".',
      'Paste the Callback URI above into the redirect uri field.',
      'Copy the app ID (under "web app") & secret into Settings → Secrets as REDDIT_CLIENT_ID and REDDIT_CLIENT_SECRET.',
    ],
  },
};

export async function GET(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  const configuredAppUrl = (process.env.APP_URL || '').replace(/\/$/, '');
  const originUrl = req.nextUrl.origin.replace(/\/$/, '');
  const baseUrl = configuredAppUrl || originUrl;
  const callbackUrl = baseUrl
    ? `${baseUrl}/api/auth/platforms/callback`
    : '/api/auth/platforms/callback';

  const serverSessions = listSanitizedOAuthSessions();
  const directConnectors = listSanitizedDirectConnectors();

  const platforms = PLATFORMS.map((platform) => {
    const meta = PLATFORM_OAUTH_ENV[platform];
    const defaults = DEFAULT_PLATFORM_AUTHS.find((a) => a.platform === platform);
    const clientIdConfigured = Boolean(process.env[meta.clientIdEnv]?.trim());
    const clientSecretConfigured = Boolean(
      process.env[meta.clientSecretEnv]?.trim()
    );
    const oauthReady = clientIdConfigured && clientSecretConfigured;

    return {
      platform,
      publishCapability: PLATFORM_PUBLISH_CAPABILITIES[platform],
      oauthReady,
      clientIdConfigured,
      clientSecretConfigured,
      clientIdEnv: meta.clientIdEnv,
      clientSecretEnv: meta.clientSecretEnv,
      portalLabel: meta.portalLabel,
      devPortal: meta.devPortal,
      setupSteps: meta.setupSteps,
      defaultScopes: defaults?.availableScopes || defaults?.scopes || [],
      serverSession: serverSessions[platform] || null,
      directConnector: directConnectors[platform] || null,
    };
  });

  const aiProviderSecrets = (await getAiProvidersCatalog()).map((provider) => ({
    id: provider.id,
    name: provider.name,
    tier: provider.tier,
    envVar: provider.envVar,
    configured: provider.configured,
  }));

  return NextResponse.json({
    callbackUrl,
    originCallbackUrl: originUrl
      ? `${originUrl}/api/auth/platforms/callback`
      : callbackUrl,
    appUrlConfigured: Boolean(configuredAppUrl),
    authConfig: {
      stateCookie: 'HttpOnly; Secure; SameSite=None; Partitioned (10m TTL)',
      pkcePlatforms: ['X (SHA-256 S256)'],
      tokenBoundary: 'Server-only session store (zero tokens exposed to browser)',
    },
    platforms,
    runtimeSettings: getRuntimeSettingStatuses(),
    platformAuths: getEffectivePlatformAuths(),
    aiProviderSecrets,
    apiEndpoints: BACKEND_API_CATALOG,
  });
}


function authorized(req: NextRequest) {
  return hasValidAdminToken(req.headers.get('authorization'));
}

export async function PUT(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  const origin = req.headers.get('origin');
  let sameOrigin = false;
  try { sameOrigin = !!origin && new URL(origin).origin === req.nextUrl.origin; }
  catch { sameOrigin = false; }
  if (!sameOrigin) {
    return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as { platformAuths?: unknown };
    const safe = sanitizePlatformAuths(body.platformAuths, getServerPlatformAuths());
    if (!safe) {
      return NextResponse.json({ error: 'platformAuths must be an array.' }, { status: 400 });
    }
    setServerPlatformAuths(safe);
    return NextResponse.json({ platformAuths: getEffectivePlatformAuths() });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to save platform policy settings.' },
      { status: 400 }
    );
  }
}
