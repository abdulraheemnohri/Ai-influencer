import {
  appendPublishLogs,
  getServerControlConfig,
  getServerPlatformAuths,
  getServerProjectConfig,
  getServerQueue,
  setServerQueue,
} from '@/lib/server-store';
import { scheduledInstant } from '@/lib/scheduler-time';
import type { PublishLogEntry, ScheduledPost } from '@/lib/studio-types';

const INTERVAL_MS = 30_000;
const workerGlobal = globalThis as typeof globalThis & {
  __pulsecraftSchedulerWorker?: ReturnType<typeof setInterval>;
  __pulsecraftSchedulerWorkerBusy?: boolean;
};

/**
 * Server-side due reminder worker for the self-hosted Node server.
 * It only promotes creator-approved Ready posts into the manual publishing
 * center; it never submits content to a social platform.
 */
export async function runDueReminderTick(now = Date.now()): Promise<number> {
  const control = getServerControlConfig();
  if (!control.schedulerEnabled || !control.dueRemindersEnabled) return 0;

  const config = getServerProjectConfig();
  const queue = getServerQueue();
  const auths = getServerPlatformAuths();
  const counts = new Map<string, number>();

  for (const post of queue) {
    if (
      post.status === 'Published' ||
      post.manualPublishState === 'awaiting_creator' ||
      post.manualPublishState === 'opened' ||
      post.manualPublishState === 'confirmed'
    ) {
      const key = `${post.platform}:${post.scheduledAt.slice(0, 10)}`;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }

  const dueIds = new Set<string>();
  for (const post of queue) {
    if (post.status !== 'Ready') continue;
    if (
      post.manualPublishState === 'confirmed' ||
      post.manualPublishState === 'skipped' ||
      post.manualPublishState === 'awaiting_creator' ||
      post.manualPublishState === 'opened'
    ) continue;

    const auth = auths.find((item) => item.platform === post.platform);
    if (
      !auth ||
      auth.status === 'Revoked' ||
      auth.allowWorkflowPublish === false ||
      auth.approvalMode === 'Read-Only Monitor'
    ) continue;

    const instant = scheduledInstant(post.scheduledAt, config.timezone || 'UTC');
    if (!Number.isFinite(instant) || instant > now) continue;

    const key = `${post.platform}:${post.scheduledAt.slice(0, 10)}`;
    const used = counts.get(key) ?? 0;
    const cap = auth.dailyPostCap ?? 4;
    if (config.enforceDailyCaps && used >= cap) continue;

    dueIds.add(post.id);
    counts.set(key, used + 1);
  }

  if (dueIds.size === 0) return 0;

  const notifiedAt = new Date(now).toISOString();
  const nextQueue: ScheduledPost[] = queue.map((post) =>
    dueIds.has(post.id)
      ? {
          ...post,
          manualPublishState: 'awaiting_creator' as const,
          manualPublishNotifiedAt: notifiedAt,
        }
      : post
  );
  setServerQueue(nextQueue);

  const logs: PublishLogEntry[] = nextQueue
    .filter((post) => dueIds.has(post.id))
    .map((post) => ({
      id: `rem-${crypto.randomUUID().slice(0, 8)}`,
      postId: post.id,
      platform: post.platform,
      title: post.title,
      mode: 'manual',
      outcome: 'Held for Approval',
      detail: 'Background scheduler marked this Ready post for creator-confirmed publishing. No platform submission was performed.',
      timestamp: notifiedAt,
    }));
  appendPublishLogs(logs);
  return dueIds.size;
}

export function startSchedulerWorker(): void {
  if (workerGlobal.__pulsecraftSchedulerWorker) return;

  const tick = async () => {
    if (workerGlobal.__pulsecraftSchedulerWorkerBusy) return;
    workerGlobal.__pulsecraftSchedulerWorkerBusy = true;
    try {
      const count = await runDueReminderTick();
      if (count > 0) console.info(`[PulseCraft] ${count} due post(s) moved to creator approval.`);
    } catch (error) {
      console.error('[PulseCraft] Background scheduler tick failed:', error);
    } finally {
      workerGlobal.__pulsecraftSchedulerWorkerBusy = false;
    }
  };

  void tick();
  workerGlobal.__pulsecraftSchedulerWorker = setInterval(() => void tick(), INTERVAL_MS);
  workerGlobal.__pulsecraftSchedulerWorker.unref?.();
  console.info(`[PulseCraft] Background due-reminder worker started (every ${INTERVAL_MS / 1000}s).`);
}

export function stopSchedulerWorker(): void {
  if (workerGlobal.__pulsecraftSchedulerWorker) {
    clearInterval(workerGlobal.__pulsecraftSchedulerWorker);
    delete workerGlobal.__pulsecraftSchedulerWorker;
  }
}
