import type { PlatformAuthRecord, ScheduledPost } from './studio-types';
import { scheduledInstant } from './scheduler-time';

export function workspaceDayKey(value: string, timeZone: string): string | null {
  const instant = scheduledInstant(value, timeZone);
  if (!Number.isFinite(instant)) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date(instant));
    const part = (type: string) => parts.find((item) => item.type === type)?.value;
    const year = part('year');
    const month = part('month');
    const day = part('day');
    return year && month && day ? `${year}-${month}-${day}` : null;
  } catch {
    return null;
  }
}

/**
 * Return posts eligible to enter the manual creator-approval queue.
 * Existing completed/awaiting items consume their platform's daily quota.
 */
export function selectDuePostIds(
  queue: ScheduledPost[],
  platformAuths: PlatformAuthRecord[],
  timeZone: string,
  enforceDailyCaps: boolean,
  now: number,
): string[] {
  const authByPlatform = new Map(platformAuths.map((auth) => [auth.platform, auth]));
  const counts = new Map<string, number>();

  for (const post of queue) {
    const consumesQuota =
      post.status === 'Published' ||
      post.manualPublishState === 'awaiting_creator' ||
      post.manualPublishState === 'opened' ||
      post.manualPublishState === 'confirmed';
    if (!consumesQuota) continue;
    const day = workspaceDayKey(post.scheduledAt, timeZone);
    if (!day) continue;
    const key = `${post.platform}:${day}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  const dueIds: string[] = [];
  for (const post of queue) {
    if (post.status !== 'Ready') continue;
    if (
      post.manualPublishState === 'confirmed' ||
      post.manualPublishState === 'skipped' ||
      post.manualPublishState === 'awaiting_creator' ||
      post.manualPublishState === 'opened'
    ) continue;

    const auth = authByPlatform.get(post.platform);
    if (
      !auth ||
      auth.status === 'Revoked' ||
      auth.allowWorkflowPublish === false ||
      auth.approvalMode === 'Read-Only Monitor'
    ) continue;

    const instant = scheduledInstant(post.scheduledAt, timeZone);
    if (!Number.isFinite(instant) || instant > now) continue;

    const day = workspaceDayKey(post.scheduledAt, timeZone);
    if (!day) continue;
    const key = `${post.platform}:${day}`;
    const used = counts.get(key) ?? 0;
    const cap = auth.dailyPostCap ?? 4;
    if (enforceDailyCaps && used >= cap) continue;

    dueIds.push(post.id);
    counts.set(key, used + 1);
  }

  return dueIds;
}
