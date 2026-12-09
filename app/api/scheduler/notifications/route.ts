import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import {
  getServerControlConfig,
  getServerPlatformAuths,
  getServerProjectConfig,
  getServerQueue,
  promoteDueQueuePostsToCreatorApproval,
} from '@/lib/server-store';
import { selectDuePostIds } from '@/lib/scheduler-worker-policy';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try {
    return new URL(origin).origin === req.nextUrl.origin;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  }
  if (!isSameOrigin(req)) {
    return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  }

  try {
    const serverControl = getServerControlConfig();
    if (!serverControl.schedulerEnabled || !serverControl.dueRemindersEnabled) {
      return NextResponse.json({
        dueCount: 0,
        selectedDueCount: 0,
        duePosts: [],
        posts: getServerQueue(),
        disabled: true,
        reason: 'Scheduler or due reminders are disabled in Server Control Center.',
      });
    }

    const config = getServerProjectConfig();
    const now = Date.now();
    const queue = getServerQueue();
    const dueIds = selectDuePostIds(
      queue,
      getServerPlatformAuths(),
      config.timezone || 'UTC',
      config.enforceDailyCaps,
      now,
    );
    const notifiedAt = new Date(now).toISOString();
    const promotedCount = promoteDueQueuePostsToCreatorApproval(dueIds, notifiedAt);
    const updatedQueue = getServerQueue();
    const promotedIds = new Set(
      updatedQueue
        .filter((post) => dueIds.includes(post.id) && post.manualPublishState === 'awaiting_creator')
        .map((post) => post.id),
    );

    return NextResponse.json(
      {
        now: notifiedAt,
        dueCount: promotedCount,
        selectedDueCount: dueIds.length,
        duePosts: updatedQueue.filter((post) => promotedIds.has(post.id)),
        posts: updatedQueue,
        timezone: config.timezone || 'UTC',
      },
      { headers: { 'Cache-Control': 'no-store, max-age=0' } },
    );
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to check scheduled notifications.' },
      { status: 500 },
    );
  }
}
