import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import { validateWebhookUrl } from '@/lib/webhook-security';
import {
  getDirectConnectorSession,
  listSanitizedDirectConnectors,
  removeDirectConnectorSession,
  saveDirectConnectorSession,
} from '@/lib/server-store';
import {
  PLATFORMS,
  type DirectConnectorMode,
  type SocialPlatform,
} from '@/lib/studio-types';

type DirectMode = Exclude<DirectConnectorMode, 'oauth'>;

async function isValidWebhookTarget(raw: string): Promise<string | null> {
  try {
    await validateWebhookUrl(raw);
    return null;
  } catch (error) {
    return error instanceof Error ? error.message : 'Webhook URL is not allowed.';
  }
}

export async function GET(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  return NextResponse.json({
    connectors: listSanitizedDirectConnectors(),
  });
}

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
      platforms?: SocialPlatform[];
      mode?: DirectMode;
      accountHandle?: string;
      accessToken?: string;
      webhookUrl?: string;
    };

    const mode: DirectMode =
      body.mode === 'webhook' || body.mode === 'direct_token'
        ? body.mode
        : 'local_bridge';

    // Bulk connect support (e.g. Connect All without OAuth)
    if (Array.isArray(body.platforms) && body.platforms.length > 0) {
      const validPlatforms = body.platforms.filter((p) =>
        PLATFORMS.includes(p)
      );
      if (validPlatforms.length === 0) {
        return NextResponse.json(
          { error: 'No valid platforms supplied.' },
          { status: 400 }
        );
      }

      if (mode === 'webhook') {
        const url = (body.webhookUrl || '').trim();
        const validationError = await isValidWebhookTarget(url);
        if (validationError) {
          return NextResponse.json({ error: validationError }, { status: 400 });
        }
      }

      const nowIso = new Date().toISOString();
      for (const platform of validPlatforms) {
        const existing = getDirectConnectorSession(platform);
        saveDirectConnectorSession({
          platform,
          mode,
          accountHandle:
            body.accountHandle?.trim() || existing?.accountHandle || platform,
          webhookUrl:
            mode === 'webhook'
              ? body.webhookUrl?.trim()
              : existing?.webhookUrl,
          hasAccessToken:
            mode === 'direct_token'
              ? Boolean(body.accessToken?.trim())
              : false,
          connectedAt: nowIso,
          _accessToken:
            mode === 'direct_token' ? body.accessToken?.trim() : undefined,
        });
      }

      return NextResponse.json({
        connected: validPlatforms,
        mode,
        connectors: listSanitizedDirectConnectors(),
      });
    }

    const platform = body.platform;
    if (!platform || !PLATFORMS.includes(platform)) {
      return NextResponse.json(
        { error: 'Valid platform name is required.' },
        { status: 400 }
      );
    }

    if (mode === 'webhook') {
      const webhookUrl = (body.webhookUrl || '').trim();
      const validationError = await isValidWebhookTarget(webhookUrl);
      if (validationError) {
        return NextResponse.json({ error: validationError }, { status: 400 });
      }
    }

    if (mode === 'direct_token') {
      const token = (body.accessToken || '').trim();
      if (!token) {
        return NextResponse.json(
          {
            error:
              'Please provide a Direct API Token / Bearer Token / Page Access Token.',
          },
          { status: 400 }
        );
      }
    }

    const nowIso = new Date().toISOString();
    saveDirectConnectorSession({
      platform,
      mode,
      accountHandle: body.accountHandle?.trim() || platform,
      webhookUrl: mode === 'webhook' ? body.webhookUrl?.trim() : undefined,
      hasAccessToken: mode === 'direct_token',
      connectedAt: nowIso,
      _accessToken:
        mode === 'direct_token' ? body.accessToken?.trim() : undefined,
    });

    const sanitized = listSanitizedDirectConnectors()[platform];
    return NextResponse.json({
      platform,
      mode,
      connector: sanitized,
      connectors: listSanitizedDirectConnectors(),
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to save direct connector.',
      },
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
  removeDirectConnectorSession(platform);
  return NextResponse.json({
    platform,
    disconnected: true,
    connectors: listSanitizedDirectConnectors(),
  });
}
