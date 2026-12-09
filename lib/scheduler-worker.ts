import {
  getServerControlConfig,
  getServerPlatformAuths,
  getServerProjectConfig,
  getServerQueue,
  promoteDueQueuePostsToCreatorApproval,
} from './server-store';
import { selectDuePostIds } from './scheduler-worker-policy';

const INTERVAL_MS = 30_000;

interface SchedulerWorkerMetrics {
  startedAt: string;
  lastTickAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  totalPromoted: number;
  lastPromotedCount: number;
}

const workerGlobal = globalThis as typeof globalThis & {
  __pulsecraftSchedulerWorker?: ReturnType<typeof setInterval>;
  __pulsecraftSchedulerWorkerBusy?: boolean;
  __pulsecraftSchedulerWorkerMetrics?: SchedulerWorkerMetrics;
};

export interface SchedulerWorkerStatus {
  enabled: boolean;
  running: boolean;
  intervalSeconds: number;
  startedAt: string | null;
  lastTickAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
  totalPromoted: number;
  lastPromotedCount: number;
}

/**
 * Server-side due reminder worker for the self-hosted Node server.
 * It only promotes policy-cleared Ready posts into the manual publishing
 * center; it never submits content to a social platform.
 */
export function runDueReminderTick(now = Date.now()): number {
  const control = getServerControlConfig();
  if (!control.schedulerEnabled || !control.dueRemindersEnabled) return 0;

  const config = getServerProjectConfig();
  const queue = getServerQueue();
  const auths = getServerPlatformAuths();
  const dueIds = selectDuePostIds(
    queue,
    auths,
    config.timezone || 'UTC',
    config.enforceDailyCaps,
    now,
  );
  if (dueIds.length === 0) return 0;

  return promoteDueQueuePostsToCreatorApproval(
    dueIds,
    new Date(now).toISOString(),
  );
}

export function getSchedulerWorkerStatus(): SchedulerWorkerStatus {
  const metrics = workerGlobal.__pulsecraftSchedulerWorkerMetrics;
  return {
    enabled: process.env.PULSECRAFT_SCHEDULER_WORKER_ENABLED === 'true',
    running: Boolean(workerGlobal.__pulsecraftSchedulerWorker),
    intervalSeconds: INTERVAL_MS / 1000,
    startedAt: metrics?.startedAt ?? null,
    lastTickAt: metrics?.lastTickAt ?? null,
    lastSuccessAt: metrics?.lastSuccessAt ?? null,
    lastError: metrics?.lastError ?? null,
    totalPromoted: metrics?.totalPromoted ?? 0,
    lastPromotedCount: metrics?.lastPromotedCount ?? 0,
  };
}

export function startSchedulerWorker(): void {
  if (workerGlobal.__pulsecraftSchedulerWorker) return;
  if (process.env.PULSECRAFT_SCHEDULER_WORKER_ENABLED !== 'true') {
    console.info('[PulseCraft] Background scheduler worker disabled. Set PULSECRAFT_SCHEDULER_WORKER_ENABLED=true on exactly one server instance to enable it.');
    return;
  }

  workerGlobal.__pulsecraftSchedulerWorkerMetrics = {
    startedAt: new Date().toISOString(),
    lastTickAt: null,
    lastSuccessAt: null,
    lastError: null,
    totalPromoted: 0,
    lastPromotedCount: 0,
  };

  const tick = () => {
    if (workerGlobal.__pulsecraftSchedulerWorkerBusy) return;
    workerGlobal.__pulsecraftSchedulerWorkerBusy = true;
    const metrics = workerGlobal.__pulsecraftSchedulerWorkerMetrics;
    if (metrics) metrics.lastTickAt = new Date().toISOString();

    try {
      const count = runDueReminderTick();
      if (metrics) {
        metrics.lastSuccessAt = new Date().toISOString();
        metrics.lastError = null;
        metrics.lastPromotedCount = count;
        metrics.totalPromoted += count;
      }
      if (count > 0) {
        console.info(`[PulseCraft] ${count} due post(s) moved to creator approval.`);
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (metrics) {
        metrics.lastError = message.slice(0, 500);
        metrics.lastPromotedCount = 0;
      }
      console.error('[PulseCraft] Background scheduler tick failed:', message);
    } finally {
      workerGlobal.__pulsecraftSchedulerWorkerBusy = false;
    }
  };

  tick();
  workerGlobal.__pulsecraftSchedulerWorker = setInterval(tick, INTERVAL_MS);
  workerGlobal.__pulsecraftSchedulerWorker.unref?.();
  console.info(`[PulseCraft] Background due-reminder worker started (every ${INTERVAL_MS / 1000}s).`);
}

export function stopSchedulerWorker(): void {
  if (workerGlobal.__pulsecraftSchedulerWorker) {
    clearInterval(workerGlobal.__pulsecraftSchedulerWorker);
    delete workerGlobal.__pulsecraftSchedulerWorker;
  }
  workerGlobal.__pulsecraftSchedulerWorkerBusy = false;
}
