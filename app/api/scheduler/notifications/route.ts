import { NextResponse } from 'next/server';
import { getServerProjectConfig, getServerQueue, updateServerQueuePost } from '@/lib/server-store';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function scheduledInstant(value: string, timeZone: string): number {
  // Scheduled values are stored as local wall-clock strings (datetime-local).
  if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(value)) return Date.parse(value);
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) return Date.parse(value);
  const [, y, mo, d, h, mi] = match;
  const desired = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi));
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(desired));
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value || 0);
  const represented = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'));
  return desired - (represented - desired);
}

export async function GET() {
  try {
    const config = getServerProjectConfig();
    const now = Date.now();
    const queue = getServerQueue();
    const due = queue.filter((post) => {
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
