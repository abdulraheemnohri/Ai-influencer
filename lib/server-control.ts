export interface ServerControlConfig {
  schedulerEnabled: boolean;
  dueRemindersEnabled: boolean;
  browserAssistanceRequested: boolean;
  maxQueueItems: number;
  publishLogRetention: number;
}

export const DEFAULT_SERVER_CONTROL_CONFIG: ServerControlConfig = {
  schedulerEnabled: true,
  dueRemindersEnabled: true,
  browserAssistanceRequested: false,
  maxQueueItems: 500,
  publishLogRetention: 100,
};

export function sanitizeServerControlConfig(
  raw: unknown,
  current: ServerControlConfig
): ServerControlConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return current;
  const value = raw as Record<string, unknown>;
  const boundedInteger = (input: unknown, fallback: number, min: number, max: number) =>
    typeof input === 'number' && Number.isFinite(input)
      ? Math.max(min, Math.min(max, Math.floor(input)))
      : fallback;

  return {
    schedulerEnabled: typeof value.schedulerEnabled === 'boolean' ? value.schedulerEnabled : current.schedulerEnabled,
    dueRemindersEnabled: typeof value.dueRemindersEnabled === 'boolean' ? value.dueRemindersEnabled : current.dueRemindersEnabled,
    browserAssistanceRequested: typeof value.browserAssistanceRequested === 'boolean' ? value.browserAssistanceRequested : current.browserAssistanceRequested,
    maxQueueItems: boundedInteger(value.maxQueueItems, current.maxQueueItems, 10, 5000),
    publishLogRetention: boundedInteger(value.publishLogRetention, current.publishLogRetention, 10, 1000),
  };
}
