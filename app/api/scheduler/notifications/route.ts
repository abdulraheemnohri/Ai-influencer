import { NextRequest, NextResponse } from 'next/server';
import { getServerProjectConfig, getServerQueue, updateServerQueuePost } from '@/lib/server-store';
import { scheduledInstant } from '@/lib/scheduler-time';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (!origin || new URL(origin).origin !== req.nextUrl.origin) {
    return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  }
  try {
    const config = getServerProjectConfig();
    const now = Date.now();
    const queue = getServerQueue();
    const due = queue.filter((post) => {
      // Auto-reminders only surface posts already cleared through the existing Ready/approval gate.
      if (post.status !== 'Ready') return false;
      if (post.status === 'Published' || post.manualPublishState === 'confirmed' || post.manualPublishState === 'skipped') return false;
      if (post.manualPublishState === 'awaiting_creator' || post.manualPublishState === 'opened') return false;
      const instant = scheduledInstant(post.scheduledAt, config.timezone || 'UTC');
      return Number.isFinite(instant) && instant <= now;
    });

    const notifiedAt = new Date().toISOString();
    for (const post of due) {
      updateServerQueuePost(post.id, {
        manualPublishState: 'awaiting_creator',
        manualPublishNotifiedAt: notifiedAt,
      });
    }

    const updatedQueue = getServerQueue();
    return NextResponse.json({
      now: notifiedAt,
      dueCount: due.length,
      duePosts: updatedQueue.filter((post) => due.some((item) => item.id === post.id)),
      posts: updatedQueue,
      timezone: config.timezone || 'UTC',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to check scheduled notifications.' },
      { status: 500 }
    );
  }
}
