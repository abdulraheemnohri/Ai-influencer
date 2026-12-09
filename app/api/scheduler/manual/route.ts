import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import {
  commitServerQueuePostPatchesAndLogs,
  getServerQueue,
} from '@/lib/server-store';
import { tryAcquirePublishLocks } from '@/lib/publish-lock';
import type { PublishLogEntry } from '@/lib/studio-types';

type ManualAction = 'opened' | 'confirm' | 'skip';

export async function POST(req: NextRequest) {
  let releasePublishLock: (() => void) | undefined;
  if (!hasValidAdminToken(req.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  }
  try {
    const origin = req.headers.get('origin');
    if (!origin || new URL(origin).origin !== req.nextUrl.origin) {
      return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
    }

    const body = (await req.json()) as { postId?: string; action?: ManualAction };
    const postId = typeof body.postId === 'string' ? body.postId.trim() : '';
    const action = body.action;
    if (!postId || !['opened', 'confirm', 'skip'].includes(String(action))) {
      return NextResponse.json({ error: 'A valid postId and action are required.' }, { status: 400 });
    }

    const queue = getServerQueue();
    const post = queue.find((item) => item.id === postId);
    if (!post) return NextResponse.json({ error: 'Scheduled post was not found.' }, { status: 404 });
    if (post.status === 'Published' || post.manualPublishState === 'confirmed') {
      return NextResponse.json({ error: 'This post is already confirmed as published.' }, { status: 409 });
    }
    const lease = tryAcquirePublishLocks([postId]);
    if (!lease) {
      return NextResponse.json({ error: 'This post is currently being dispatched. Wait for the dispatch result before confirming or skipping it.' }, { status: 409 });
    }
    releasePublishLock = lease.release;

    if (post.manualPublishState !== 'awaiting_creator' && post.manualPublishState !== 'opened') {
      return NextResponse.json({ error: 'Prepare this post for manual publishing before confirming it.' }, { status: 409 });
    }

    const now = new Date().toISOString();
    const patch =
      action === 'confirm'
        ? { status: 'Published' as const, manualPublishState: 'confirmed' as const, manualPublishConfirmedAt: now }
        : action === 'skip'
          ? { manualPublishState: 'skipped' as const }
          : { manualPublishState: 'opened' as const };

    const logs: PublishLogEntry[] = action === 'opened'
      ? []
      : [{
          id: `pub-${crypto.randomUUID().slice(0, 8)}`,
          postId,
          platform: post.platform,
          title: post.title,
          mode: 'manual',
          outcome: action === 'confirm' ? 'Published' : 'Held for Approval',
          detail: action === 'confirm'
            ? 'Creator explicitly confirmed native publication in Publishing Center.'
            : 'Creator skipped this manual publishing draft.',
          timestamp: now,
        }];
    const committed = commitServerQueuePostPatchesAndLogs(
      [{ id: postId, patch }],
      logs,
    );
    const posts = committed.queue;

    return NextResponse.json({
      posts,
      action,
      message: action === 'confirm'
        ? 'Creator confirmation recorded.'
        : action === 'skip'
          ? 'Draft marked as skipped.'
          : 'Platform opened state recorded.',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Manual publishing action failed.' },
      { status: 400 }
    );
  } finally {
    releasePublishLock?.();
  }
}
