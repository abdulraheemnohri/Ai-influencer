import { NextRequest, NextResponse } from 'next/server';
import {
  getLocalAdminConfigured,
  isLocalLoopbackHostname,
  setLocalConfigValues,
} from '@/lib/local-vault';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isLocalLoopbackHostname(req.nextUrl.hostname)) {
    return NextResponse.json({ error: 'First-run setup is allowed only from this computer using localhost or 127.0.0.1.' }, { status: 403 });
  }

  const origin = req.headers.get('origin');
  let sameOrigin = false;
  try { sameOrigin = Boolean(origin) && new URL(origin!).origin === req.nextUrl.origin; }
  catch { sameOrigin = false; }
  if (!sameOrigin) {
    return NextResponse.json({ error: 'Same-origin local setup request required.' }, { status: 403 });
  }

  if (getLocalAdminConfigured()) {
    return NextResponse.json({ error: 'Local setup has already been completed. Sign in with the administrator token.' }, { status: 409 });
  }

  try {
    const body = (await req.json()) as { adminToken?: unknown };
    const adminToken = typeof body.adminToken === 'string' ? body.adminToken.trim() : '';
    if (adminToken.length < 32 || adminToken.length > 256) {
      return NextResponse.json({ error: 'Generate an administrator token containing 32–256 characters.' }, { status: 400 });
    }
    setLocalConfigValues({ PULSECRAFT_ADMIN_TOKEN: adminToken });
    return NextResponse.json({
      ok: true,
      message: 'Local administrator created. The token is stored in the encrypted local vault; keep a recovery copy in your password manager.',
    }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to complete local setup.' },
      { status: 500 },
    );
  }
}
