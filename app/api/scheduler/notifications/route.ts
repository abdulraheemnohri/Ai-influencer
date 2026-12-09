import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import { getServerControlConfig, getServerPlatformAuths, getServerProjectConfig, getServerQueue, updateServerQueuePost } from '@/lib/server-store';
import { scheduledInstant } from '@/lib/scheduler-time';
import type { ScheduledPost } from '@/lib/studio-types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  const origin = req.headers.get('origin');
  if (!origin || new URL(origin).origin !== req.nextUrl.origin) {
    return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  }
  try {
    const serverControl = getServerControlConfig();
    if (!serverControl.schedulerEnabled || !serverControl.dueRemindersEnabled) {
      return NextResponse.json({ dueCount: 0, duePosts: [], posts: getServerQueue(), disabled: true, reason: 'Scheduler or due reminders are disabled in Server Control Center.' });
    }
    const config = getServerProjectConfig();
    const now = Date.now();
    const platformAuths = getServerPlatformAuths();
    const queue = getServerQueue();
    const dailyCounts = new Map<string, number>();
    for (const existing of queue) {
      if (existing.status === 'Published' || existing.manualPublishState === 'awaiting_creator' || existing.manualPublishState === 'opened') {
        const key = `${existing.platform}:${existing.scheduledAt.slice(0, 10)}`;
        dailyCounts.set(key, (dailyCounts.get(key) || 0) + 1);
      }
    }

    const due: ScheduledPost[] = [];
    for (const post of queue) {
      // Only posts explicitly promoted to Ready can be auto-reminded.
      if (post.status !== 'Ready') continue;
      if (post.manualPublishState === 'confirmed' || post.manualPublishState === 'skipped' ||
          post.manualPublishState === 'awaiting_creator' || post.manualPublishState === 'opened') continue;
      const auth = platformAuths.find((item) => item.platform === post.platform);
      if (!auth || auth.status === 'Revoked' || auth.allowWorkflowPublish === false ||
          auth.approvalMode === 'Read-Only Monitor') continue;
      const instant = scheduledInstant(post.scheduledAt, config.timezone || 'UTC');
      if (!Number.isFinite(instant) || instant > now) continue;
      const dayKey = `${post.platform}:${post.scheduledAt.slice(0, 10)}`;
      const used = dailyCounts.get(dayKey) || 0;
      const cap = auth.dailyPostCap ?? 4;
      if (config.enforceDailyCaps && used >= cap) continue;
      due.push(post);
      dailyCounts.set(dayKey, used + 1);
    }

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
