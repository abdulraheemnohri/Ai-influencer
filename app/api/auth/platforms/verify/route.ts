import { NextRequest, NextResponse } from 'next/server';
import {
  getServerOAuthSession,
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
    const defaults = DEFAULT_PLATFORM_AUTHS.find((a) => a.platform === platform);
    const record = body.authRecord || defaults;

    const checks = [
      {
        name: 'Client ID Secret',
        passed: hasClientId,
        detail: hasClientId
          ? `${envSpec.idEnv} loaded in server process.env`
          : `Missing ${envSpec.idEnv} in Settings → Secrets`,
      },
      {
        name: 'Client Secret',
        passed: hasClientSecret,
        detail: hasClientSecret
          ? `${envSpec.secretEnv} loaded in server process.env`
          : `Missing ${envSpec.secretEnv} in Settings → Secrets`,
      },
      {
        name: 'OAuth Token Session',
        passed: Boolean(session?.hasAccessToken),
        detail: session?.hasAccessToken
          ? `Verified server OAuth session (${session.accountHandle || platform}) connected ${session.connectedAt.slice(0, 10)}`
          : 'No live OAuth token exchanged yet (Delegated workspace policy applies for simulation).',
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
  return NextResponse.json({
    platform,
    disconnected: true,
  });
}
