import type { PublishLogEntry, ScheduledPost } from './studio-types';

export type ManualPublishAction = 'opened' | 'confirm' | 'skip';

export interface ManualPublishTransition {
  patch: Partial<ScheduledPost>;
  log: PublishLogEntry | null;
  message: string;
}

export type ManualPublishTransitionResult =
  | { ok: true; transition: ManualPublishTransition }
  | { ok: false; status: 404 | 409; error: string };

/**
 * Pure transition policy shared by the legacy body-based endpoint and the
 * resource-oriented manual-drafts endpoints.
 */
export function buildManualPublishTransition(
  post: ScheduledPost | undefined,
  postId: string,
  action: ManualPublishAction,
  now: string,
): ManualPublishTransitionResult {
  if (!post) {
    return { ok: false, status: 404, error: 'Scheduled post was not found.' };
  }

  if (post.status === 'Published' || post.manualPublishState === 'confirmed') {
    return { ok: false, status: 409, error: 'This post is already confirmed as published.' };
  }

  if (post.manualPublishState === 'skipped') {
    return { ok: false, status: 409, error: 'This draft has already been skipped.' };
  }

  if (post.manualPublishState !== 'awaiting_creator' && post.manualPublishState !== 'opened') {
    return {
      ok: false,
      status: 409,
      error: 'Prepare this post for manual publishing before confirming it.',
    };
  }

  if (action === 'opened') {
    return {
      ok: true,
      transition: {
        patch: { manualPublishState: 'opened' },
        log: null,
        message: 'Platform opened state recorded.',
      },
    };
  }

  if (action === 'confirm') {
    return {
      ok: true,
      transition: {
        patch: {
          status: 'Published',
          manualPublishState: 'confirmed',
          manualPublishConfirmedAt: now,
        },
        log: {
          id: `pub-${crypto.randomUUID().slice(0, 8)}`,
          postId,
          platform: post.platform,
          title: post.title,
          mode: 'manual',
          outcome: 'Published',
          detail: 'Creator explicitly confirmed native publication in Publishing Center.',
          timestamp: now,
        },
        message: 'Creator confirmation recorded.',
      },
    };
  }

  return {
    ok: true,
    transition: {
      patch: { manualPublishState: 'skipped' },
      log: {
        id: `pub-${crypto.randomUUID().slice(0, 8)}`,
        postId,
        platform: post.platform,
        title: post.title,
        mode: 'manual',
        outcome: 'Skipped',
        detail: 'Creator explicitly skipped this manual publishing draft.',
        timestamp: now,
      },
      message: 'Draft marked as skipped.',
    },
  };
}
