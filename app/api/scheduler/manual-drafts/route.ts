import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import { getServerQueue } from '@/lib/server-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type DraftFilter = 'active' | 'published' | 'skipped' | 'all';

function matchesFilter(
  state: string | undefined,
  filter: DraftFilter,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'published') return state === 'confirmed';
  if (filter === 'skipped') return state === 'skipped';
  return state === 'awaiting_creator' || state === 'opened';
}

export async function GET(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  }

  const rawFilter = req.nextUrl.searchParams.get('state') || 'active';
  const filter: DraftFilter = ['active', 'published', 'skipped', 'all'].includes(rawFilter)
    ? rawFilter as DraftFilter
    : 'active';
  const limitRaw = Number(req.nextUrl.searchParams.get('limit') || 100);
  const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(250, Math.floor(limitRaw))) : 100;

  const drafts = getServerQueue()
    .filter((post) => matchesFilter(post.manualPublishState, filter))
    .sort((a, b) =>
      (b.manualPublishNotifiedAt || b.scheduledAt).localeCompare(
        a.manualPublishNotifiedAt || a.scheduledAt,
      ),
    )
    .slice(0, limit);

  return NextResponse.json(
    {
      drafts,
      filter,
      limit,
      counts: {
        active: getServerQueue().filter((post) =>
          post.manualPublishState === 'awaiting_creator' || post.manualPublishState === 'opened'
        ).length,
        published: getServerQueue().filter((post) => post.manualPublishState === 'confirmed').length,
        skipped: getServerQueue().filter((post) => post.manualPublishState === 'skipped').length,
      },
      fetchedAt: new Date().toISOString(),
    },
    { headers: { 'Cache-Control': 'no-store, max-age=0' } },
  );
}
