import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import {
  getDirectConnectorSession,
  getServerOAuthSession,
  removeDirectConnectorSession,
  removeServerOAuthSession,
} from '@/lib/server-store';
import {
  DEFAULT_PLATFORM_AUTHS,
  PLATFORMS,
  type PlatformAuthRecord,
  type SocialPlatform,
} from '@/lib/studio-types';

const PLATFORM_ENV_KEYS: Record<
  SocialPlatform,
  { idEnv: string; secretEnv: string; pkce: boolean }
> = {
  Instagram: { idEnv: 'INSTAGRAM_CLIENT_ID', secretEnv: 'INSTAGRAM_CLIENT_SECRET', pkce: false },
  TikTok: { idEnv: 'TIKTOK_CLIENT_KEY', secretEnv: 'TIKTOK_CLIENT_SECRET', pkce: false },
  YouTube: { idEnv: 'YOUTUBE_CLIENT_ID', secretEnv: 'YOUTUBE_CLIENT_SECRET', pkce: false },
  X: { idEnv: 'X_CLIENT_ID', secretEnv: 'X_CLIENT_SECRET', pkce: true },
  LinkedIn: { idEnv: 'LINKEDIN_CLIENT_ID', secretEnv: 'LINKEDIN_CLIENT_SECRET', pkce: false },
  Facebook: { idEnv: 'FACEBOOK_APP_ID', secretEnv: 'FACEBOOK_APP_SECRET', pkce: false },
  Threads: { idEnv: 'THREADS_APP_ID', secretEnv: 'THREADS_APP_SECRET', pkce: false },
  Pinterest: { idEnv: 'PINTEREST_APP_ID', secretEnv: 'PINTEREST_APP_SECRET', pkce: false },
  Snapchat: { idEnv: 'SNAPCHAT_CLIENT_ID', secretEnv: 'SNAPCHAT_CLIENT_SECRET', pkce: false },
  Reddit: { idEnv: 'REDDIT_CLIENT_ID', secretEnv: 'REDDIT_CLIENT_SECRET', pkce: false },
};

export async function POST(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  const origin = req.headers.get('origin');
  let sameOrigin = false;
  try { sameOrigin = !!origin && new URL(origin).origin === req.nextUrl.origin; }
  catch { sameOrigin = false; }
  if (!sameOrigin) return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  try {
    const body = (await req.json()) as {
      platform?: SocialPlatform;
      authRecord?: PlatformAuthRecord;
    };

    const platform = body.platform;
    if (!platform || !PLATFORMS.includes(platform)) {
      return NextResponse.json(
        { error: 'Valid platform name is required.' },
        { status: 400 }
      );
    }

    const envSpec = PLATFORM_ENV_KEYS[platform];
    const hasClientId = Boolean(process.env[envSpec.idEnv]?.trim());
    const hasClientSecret = Boolean(process.env[envSpec.secretEnv]?.trim());
    const session = getServerOAuthSession(platform);
    const directConnector = getDirectConnectorSession(platform);
    const defaults = DEFAULT_PLATFORM_AUTHS.find((a) => a.platform === platform);
    const record = body.authRecord || defaults;

    const directActive = Boolean(
      directConnector ||
        record?.status === 'Connected (Local Bridge)' ||
        record?.status === 'Connected (Webhook)' ||
        record?.status === 'Connected (Direct)'
    );

    const checks = [
      {
        name: 'OAuth-Free Direct Connector',
        passed: directActive,
        detail: directConnector
          ? `Active (${directConnector.mode === 'webhook' ? `Webhook: ${directConnector.webhookUrl}` : directConnector.mode === 'direct_token' ? 'Direct Access Token' : 'Self-Hosted Local Bridge'})`
          : directActive
          ? `Active (${record?.status})`
          : 'Not activated yet — click Connect Without OAuth on the card',
      },
      {
        name: 'Optional OAuth Secrets',
        passed: hasClientId && hasClientSecret,
        detail:
          hasClientId && hasClientSecret
            ? `${envSpec.idEnv} & ${envSpec.secretEnv} loaded (OAuth optional)`
            : 'Skipped — OAuth is optional when using Direct / Webhook / Local Bridge',
      },
      {
        name: 'Live Dispatch Channel',
        passed: Boolean(directActive || session?.hasAccessToken),
        detail: directActive
          ? `Ready to publish without OAuth via ${directConnector?.mode || record?.connectorMode || 'local_bridge'}`
          : session?.hasAccessToken
          ? `Verified server OAuth session (${session.accountHandle || platform})`
          : 'Connect via Direct Bridge, Webhook, or Direct Token (or OAuth).',
      },
      {
        name: 'Scope & Policy Validation',
        passed: Boolean(record && record.scopes.length > 0 && record.status !== 'Revoked'),
        detail: `${record?.scopes.length || 0} scopes · ${record?.approvalMode || 'Require Approval'} · cap ${
          record?.dailyPostCap ?? 4
        }/day`,
      },
    ];

    return NextResponse.json({
      platform,
      oauthReady: hasClientId && hasClientSecret,
      directActive,
      pkceSupported: envSpec.pkce,
      serverSession: session
        ? {
            platform: session.platform,
            accountHandle: session.accountHandle,
            scopes: session.scopes,
            connectedAt: session.connectedAt,
            hasAccessToken: session.hasAccessToken,
            hasRefreshToken: session.hasRefreshToken,
          }
        : null,
      checks,
      verifiedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Verification failed.' },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  const origin = req.headers.get('origin');
  let sameOrigin = false;
  try { sameOrigin = !!origin && new URL(origin).origin === req.nextUrl.origin; }
  catch { sameOrigin = false; }
  if (!sameOrigin) return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  const platform = req.nextUrl.searchParams.get('platform') as
    | SocialPlatform
    | null;
  if (!platform || !PLATFORMS.includes(platform)) {
    return NextResponse.json(
      { error: 'Valid platform query parameter is required.' },
      { status: 400 }
    );
  }
  removeServerOAuthSession(platform);
  removeDirectConnectorSession(platform);
  return NextResponse.json({
    platform,
    disconnected: true,
  });
}
