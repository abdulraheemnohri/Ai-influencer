import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import { PLATFORMS, type SocialPlatform } from '@/lib/studio-types';

const OAUTH_ENDPOINTS: Record<
  SocialPlatform,
  {
    authUrl: string;
    clientIdEnv: string;
    clientSecretEnv: string;
    scope: string;
    scopeSeparator: ' ' | ',';
    clientIdParam?: string;
  }
> = {
  Instagram: {
    authUrl: 'https://www.instagram.com/oauth/authorize',
    clientIdEnv: 'INSTAGRAM_CLIENT_ID',
    clientSecretEnv: 'INSTAGRAM_CLIENT_SECRET',
    scope: 'instagram_business_basic,instagram_business_content_publish',
    scopeSeparator: ',',
  },
  TikTok: {
    authUrl: 'https://www.tiktok.com/v2/auth/authorize/',
    clientIdEnv: 'TIKTOK_CLIENT_KEY',
    clientSecretEnv: 'TIKTOK_CLIENT_SECRET',
    scope: 'user.info.basic,video.publish',
    scopeSeparator: ',',
    clientIdParam: 'client_key',
  },
  YouTube: {
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    clientIdEnv: 'YOUTUBE_CLIENT_ID',
    clientSecretEnv: 'YOUTUBE_CLIENT_SECRET',
    scope:
      'https://www.googleapis.com/auth/youtube.readonly https://www.googleapis.com/auth/youtube.upload',
    scopeSeparator: ' ',
  },
  X: {
    authUrl: 'https://twitter.com/i/oauth2/authorize',
    clientIdEnv: 'X_CLIENT_ID',
    clientSecretEnv: 'X_CLIENT_SECRET',
    scope: 'tweet.read tweet.write users.read offline.access',
    scopeSeparator: ' ',
  },
  LinkedIn: {
    authUrl: 'https://www.linkedin.com/oauth/v2/authorization',
    clientIdEnv: 'LINKEDIN_CLIENT_ID',
    clientSecretEnv: 'LINKEDIN_CLIENT_SECRET',
    scope: 'openid profile w_member_social',
    scopeSeparator: ' ',
  },
  Facebook: {
    authUrl: 'https://www.facebook.com/v21.0/dialog/oauth',
    clientIdEnv: 'FACEBOOK_APP_ID',
    clientSecretEnv: 'FACEBOOK_APP_SECRET',
    scope: 'pages_manage_posts,pages_read_engagement',
    scopeSeparator: ',',
  },
  Threads: {
    authUrl: 'https://threads.net/oauth/authorize',
    clientIdEnv: 'THREADS_APP_ID',
    clientSecretEnv: 'THREADS_APP_SECRET',
    scope: 'threads_basic,threads_content_publish',
    scopeSeparator: ',',
  },
  Pinterest: {
    authUrl: 'https://www.pinterest.com/oauth/',
    clientIdEnv: 'PINTEREST_APP_ID',
    clientSecretEnv: 'PINTEREST_APP_SECRET',
    scope: 'boards:read,pins:write',
    scopeSeparator: ',',
  },
  Snapchat: {
    authUrl: 'https://accounts.snapchat.com/login/oauth2/authorize',
    clientIdEnv: 'SNAPCHAT_CLIENT_ID',
    clientSecretEnv: 'SNAPCHAT_CLIENT_SECRET',
    scope: 'snapchat-marketing-api',
    scopeSeparator: ' ',
  },
  Reddit: {
    authUrl: 'https://www.reddit.com/api/v1/authorize',
    clientIdEnv: 'REDDIT_CLIENT_ID',
    clientSecretEnv: 'REDDIT_CLIENT_SECRET',
    scope: 'identity read submit',
    scopeSeparator: ' ',
  },
};

function resolveScopeString(
  platform: SocialPlatform,
  rawScopesParam: string | null,
  fallback: string,
  separator: ' ' | ','
): string {
  if (!rawScopesParam || !rawScopesParam.trim()) return fallback;
  const cleaned = rawScopesParam
    .split(',')
    .map((s) => s.trim())
    .filter((s) => /^[a-zA-Z0-9_.:/-]+$/.test(s));
  if (cleaned.length === 0) return fallback;

  if (platform === 'YouTube') {
    const mapped = cleaned.map((s) =>
      s.startsWith('https://')
        ? s
        : `https://www.googleapis.com/auth/${s}`
    );
    return mapped.join(' ');
  }
  return cleaned.join(separator);
}

export async function GET(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  const platformParam = req.nextUrl.searchParams.get('platform') as
    | SocialPlatform
    | null;
  if (!platformParam || !PLATFORMS.includes(platformParam)) {
    return NextResponse.json(
      { error: 'Invalid or unsupported social platform.' },
      { status: 400 }
    );
  }

  const baseUrl = (process.env.APP_URL || '').replace(/\/$/, '');
  const redirectUri = baseUrl
    ? `${baseUrl}/api/auth/platforms/callback`
    : `${req.nextUrl.origin}/api/auth/platforms/callback`;

  const spec = OAUTH_ENDPOINTS[platformParam];
  const clientId = process.env[spec.clientIdEnv]?.trim();
  const clientSecret = process.env[spec.clientSecretEnv]?.trim();

  if (!clientId || !clientSecret) {
    const missingEnvVars = [
      ...(clientId ? [] : [spec.clientIdEnv]),
      ...(clientSecret ? [] : [spec.clientSecretEnv]),
    ];
    return NextResponse.json(
      {
        error: `${platformParam} OAuth requires ${missingEnvVars.join(' and ')} in Settings → Secrets. Register this Callback URI in your ${platformParam} developer app: ${redirectUri}`,
        redirectUri,
        missingEnvVars,
      },
      { status: 400 }
    );
  }

  const nonce = crypto.randomBytes(16).toString('hex');
  const stateValue = `${platformParam}:${nonce}`;
  const requestedScope = resolveScopeString(
    platformParam,
    req.nextUrl.searchParams.get('scopes'),
    spec.scope,
    spec.scopeSeparator
  );

  const params = new URLSearchParams({
    [spec.clientIdParam || 'client_id']: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: requestedScope,
    state: stateValue,
  });

  let codeVerifier: string | undefined;
  if (platformParam === 'X') {
    codeVerifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto
      .createHash('sha256')
      .update(codeVerifier)
      .digest('base64url');
    params.set('code_challenge', codeChallenge);
    params.set('code_challenge_method', 'S256');
  }
  if (platformParam === 'YouTube') {
    params.set('access_type', 'offline');
    params.set('prompt', 'consent');
  }
  if (platformParam === 'Reddit') {
    params.set('duration', 'permanent');
  }

  const res = NextResponse.json({
    url: `${spec.authUrl}?${params.toString()}`,
    redirectUri,
  });

  const cookiePayload = JSON.stringify({
    state: stateValue,
    codeVerifier,
  });

  res.cookies.set('pulsecraft_oauth_state', cookiePayload, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    partitioned: true,
    maxAge: 600,
    path: '/',
  });

  return res;
}
