import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import { basename, dirname, resolve } from 'node:path';
import { existsSync, accessSync, constants } from 'node:fs';
import { getPublishLogs, getServerControlConfig, getServerQueue, setServerControlConfig } from '@/lib/server-store';
import { sanitizeServerControlConfig } from '@/lib/server-control';
import { getSchedulerWorkerStatus } from '@/lib/scheduler-worker';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function hasAdminToken(req: NextRequest) {
  return hasValidAdminToken(req.headers.get('authorization'));
}

function isSameOrigin(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try { return new URL(origin).origin === req.nextUrl.origin; }
  catch { return false; }
}

function snapshot() {
  const queue = getServerQueue();
  const config = getServerControlConfig();
  const memory = process.memoryUsage();
  const dataPath = resolve(process.env.PULSECRAFT_DATA_FILE || 'data/scheduler-state.json');
  let writable: boolean | null = null;
  try {
    accessSync(existsSync(dataPath) ? dataPath : dirname(dataPath), constants.W_OK);
    writable = true;
  } catch { writable = false; }
  const envEnabled = process.env.PULSECRAFT_BROWSER_AUTOMATION_ENABLED === 'true';

  return {
    ok: true,
    runtime: 'nodejs',
    nodeVersion: process.version,
    platform: process.platform,
    serverTime: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    schedulerWorker: getSchedulerWorkerStatus(),
    memory: { rss: memory.rss, heapUsed: memory.heapUsed, heapTotal: memory.heapTotal },
    storage: {
      configured: Boolean(process.env.PULSECRAFT_DATA_FILE),
      pathLabel: process.env.PULSECRAFT_DATA_FILE ? `Custom file: ${basename(dataPath)}` : 'Default local state file',
      writable,
    },
    browser: {
      envEnabled,
      requested: config.browserAssistanceRequested,
      effective: envEnabled && config.browserAssistanceRequested,
      status: !envEnabled ? 'environment-disabled' : config.browserAssistanceRequested ? 'enabled-by-policy' : 'not-requested',
    },
    queue: {
      total: queue.length,
      ready: queue.filter((post) => post.status === 'Ready').length,
      queued: queue.filter((post) => post.status === 'Queued').length,
      published: queue.filter((post) => post.status === 'Published').length,
    },
    logs: getPublishLogs().length,
    recentLogs: getPublishLogs().slice(0, 10).map(({ id, platform, title, outcome, detail, timestamp }) => ({ id, platform, title, outcome, detail, timestamp })),
    config,
    environment: {
      nodeEnv: process.env.NODE_ENV || 'development',
      port: process.env.PORT || '3000',
      customDataFile: Boolean(process.env.PULSECRAFT_DATA_FILE),
      browserFlag: envEnabled,
      adminTokenConfigured: Boolean(process.env.PULSECRAFT_ADMIN_TOKEN),
    },
  };
}

export async function GET(req: NextRequest) {
  if (!hasAdminToken(req)) {
    return NextResponse.json({ error: 'Set PULSECRAFT_ADMIN_TOKEN and enter it in Server Control Center.' }, { status: 403 });
  }
  return NextResponse.json(snapshot(), { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(req: NextRequest) {
  if (!hasAdminToken(req) || !isSameOrigin(req)) {
    return NextResponse.json({ error: 'A valid PULSECRAFT_ADMIN_TOKEN and same-origin request are required.' }, { status: 403 });
  }
  try {
    const current = getServerControlConfig();
    const safe = sanitizeServerControlConfig(await req.json(), current);
    setServerControlConfig(safe);
    return NextResponse.json(snapshot(), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to save server settings.' }, { status: 400 });
  }
}
