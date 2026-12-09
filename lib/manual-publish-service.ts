import {
  commitServerQueuePostPatchesAndLogs,
  getServerQueue,
} from './server-store';
import { tryAcquirePublishLocks } from './publish-lock';
import {
  buildManualPublishTransition,
  type ManualPublishAction,
} from './manual-publish';

export type ApplyManualPublishActionResult =
  | {
      ok: true;
      action: ManualPublishAction;
      message: string;
      posts: ReturnType<typeof getServerQueue>;
    }
  | { ok: false; status: 404 | 409; error: string };

/**
 * Apply a creator action with the same per-post lock and atomic queue/audit
 * commit used by live publishing. The post is re-read after acquiring the lock.
 */
export function applyManualPublishAction(
  postId: string,
  action: ManualPublishAction,
): ApplyManualPublishActionResult {
  const safeId = postId.trim().slice(0, 64);
  if (!safeId) return { ok: false, status: 404, error: 'Scheduled post was not found.' };

  const lease = tryAcquirePublishLocks([safeId]);
  if (!lease) {
    return {
      ok: false,
      status: 409,
      error: 'This post is currently being dispatched. Wait for the dispatch result before confirming or skipping it.',
    };
  }

  try {
    const post = getServerQueue().find((item) => item.id === safeId);
    const now = new Date().toISOString();
    const decision = buildManualPublishTransition(post, safeId, action, now);
    if (!decision.ok) {
      return { ok: false, status: decision.status, error: decision.error };
    }

    const committed = commitServerQueuePostPatchesAndLogs(
      [{ id: safeId, patch: decision.transition.patch }],
      decision.transition.log ? [decision.transition.log] : [],
    );

    return {
      ok: true,
      action,
      message: decision.transition.message,
      posts: committed.queue,
    };
  } finally {
    lease.release();
  }
}
