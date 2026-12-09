import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import {
  getLocalConfigStatuses,
  setLocalConfigValues,
} from '@/lib/local-vault';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try { return new URL(origin).origin === req.nextUrl.origin; }
  catch { return false; }
}

export async function GET(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Local administrator token required.' }, { status: 403 });
  }
  try {
    return NextResponse.json(
      { fields: getLocalConfigStatuses(), storage: 'encrypted-local-vault' },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to read local configuration.' },
      { status: 500 },
    );
  }
}

export async function PUT(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Local administrator token required.' }, { status: 403 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  }
  try {
    const body = (await req.json()) as { values?: unknown };
    if (!body.values || typeof body.values !== 'object' || Array.isArray(body.values)) {
      return NextResponse.json({ error: 'A local configuration values object is required.' }, { status: 400 });
    }
    const result = setLocalConfigValues(body.values as Record<string, string | null>);
    return NextResponse.json({
      ...result,
      fields: getLocalConfigStatuses(),
      message: 'Local configuration was encrypted and saved on this computer.',
    }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to save local configuration.' },
      { status: 400 },
    );
  }
}
