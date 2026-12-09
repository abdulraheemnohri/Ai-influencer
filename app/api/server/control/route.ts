import { NextRequest, NextResponse } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { basename, dirname, resolve } from 'node:path';
import { existsSync, accessSync, constants } from 'node:fs';
import { getPublishLogs, getServerControlConfig, getServerQueue, setServerControlConfig } from '@/lib/server-store';
import { sanitizeServerControlConfig } from '@/lib/server-control';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function isLocalHost(req: NextRequest) {
  const host = req.nextUrl.hostname.toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
}

function hasAdminToken(req: NextRequest) {
  const expected = process.env.PULSECRAFT_ADMIN_TOKEN;
  const supplied = req.headers.get('authorization')?.replace(/^Bearer\\s+/i, '');
  if (!expected || !supplied) return false;
  const left = Buffer.from(expected);
  const right = Buffer.from(supplied);
  return left.length === right.length && timingSafeEqual(left, right);
}

function isSameOrigin(req: NextRequest) {
  const origin = req.headers.get('origin');
  return !!origin && new URL(origin).origin === req.nextUrl.origin;
}

function isLocalSameOrigin(req: NextRequest) {
  const isLocal = isLocalHost(req);
  return isLocal && isSameOrigin(req);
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
    },
  };
}

export async function GET(req: NextRequest) {
  // GET is read-only; browsers commonly omit Origin on same-origin GET requests.
  if (!isLocalHost(req) && !hasAdminToken(req)) {
    return NextResponse.json({ error: 'Server Control Center is available only from same-origin localhost.' }, { status: 403 });
  }
  return NextResponse.json(snapshot(), { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(req: NextRequest) {
  if (!isLocalSameOrigin(req) && !(hasAdminToken(req) && isSameOrigin(req))) {
    return NextResponse.json({ error: 'Server settings can only be changed from same-origin localhost.' }, { status: 403 });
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
