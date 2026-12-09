import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import { issueLiveTicket } from '@/lib/live-tickets';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) {
    return NextResponse.json(
      { error: 'Server admin token required to start a billable live session.' },
      { status: 403 },
    );
  }

  const origin = req.headers.get('origin');
  let sameOrigin = false;
  if (!origin) {
    // Native clients may omit Origin only when the operator explicitly enables
    // this flag; the bearer token remains mandatory in every case.
    sameOrigin = process.env.PULSECRAFT_WS_ALLOW_NO_ORIGIN === 'true';
  } else {
    try {
      const configuredOrigin = process.env.APP_URL
        ? new URL(process.env.APP_URL).origin
        : req.nextUrl.origin;
      sameOrigin = new URL(origin).origin === configuredOrigin;
    } catch {
      sameOrigin = false;
    }
  }
  if (!sameOrigin) {
    return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  }

  try {
    const issued = issueLiveTicket();
    return NextResponse.json(
      {
        ticket: issued.ticket,
        expiresAt: new Date(issued.expiresAt).toISOString(),
        expiresInSeconds: 60,
        singleUse: true,
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to issue live session ticket.' },
      { status: 503 },
    );
  }
}
