import { mkdirSync, readFileSync, renameSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import type { PlatformAuthRecord, ProjectControlConfig, PublishLogEntry, ScheduledPost } from '@/lib/studio-types';
import type { ServerControlConfig } from '@/lib/server-control';

export interface PersistedSchedulerState {
  queue?: ScheduledPost[];
  publishLogs?: PublishLogEntry[];
  projectConfig?: ProjectControlConfig;
  platformAuths?: PlatformAuthRecord[];
  serverControl?: ServerControlConfig;
}

const dataFile = process.env.PULSECRAFT_DATA_FILE || join(process.cwd(), 'data', 'scheduler-state.json');

export function readPersistedSchedulerState(): PersistedSchedulerState | null {
  try {
    const parsed = JSON.parse(readFileSync(dataFile, 'utf8')) as PersistedSchedulerState;
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    console.error('[PulseCraft] Scheduler persistence read failed:', error);
    return null;
  }
}

export function writePersistedSchedulerState(state: PersistedSchedulerState): void {
  const directory = dirname(dataFile);
  mkdirSync(directory, { recursive: true });
  const temporaryFile = `${dataFile}.${process.pid}.${randomUUID()}.tmp`;
  writeFileSync(temporaryFile, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
  try { chmodSync(temporaryFile, 0o600); } catch { /* Windows ACLs are managed by the OS. */ }
  renameSync(temporaryFile, dataFile);
}
