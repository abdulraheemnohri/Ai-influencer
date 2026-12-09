import { NextRequest, NextResponse } from 'next/server';
import {
  getLocalAdminConfigured,
  isLocalLoopbackHostname,
} from '@/lib/local-vault';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Safe first-run metadata only; never returns secrets or configuration values. */
export async function GET(req: NextRequest) {
  const isLocal = isLocalLoopbackHostname(req.nextUrl.hostname);
  return NextResponse.json(
    {
      ok: true,
      setupRequired: !getLocalAdminConfigured(),
      localBrowserRequiredForSetup: !getLocalAdminConfigured(),
      localOrigin: isLocal,
      mode: 'offline-first-local',
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } },
  );
}
