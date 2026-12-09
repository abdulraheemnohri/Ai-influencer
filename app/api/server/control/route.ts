import { NextRequest, NextResponse } from 'next/server';
import { basename } from 'node:path';
import { getPublishLogs, getServerControlConfig, getServerQueue, setServerControlConfig } from '@/lib/server-store';
import { sanitizeServerControlConfig } from '@/lib/server-control';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function snapshot() {
  const queue = getServerQueue();
  const config = getServerControlConfig();
  const envEnabled = process.env.PULSECRAFT_BROWSER_AUTOMATION_ENABLED === 'true';
  const dataPath = process.env.PULSECRAFT_DATA_FILE || 'data/scheduler-state.json';
  return {
    ok: true,
    runtime: 'nodejs',
    nodeVersion: process.version,
    platform: process.platform,
    serverTime: new Date().toISOString(),
    uptimeSeconds: Math.floor(process.uptime()),
    memory: process.memoryUsage(),
    storage: {
      configured: true,
      pathLabel: process.env.PULSECRAFT_DATA_FILE ? `Custom file: ${basename(dataPath)}` : 'Default local state file',
      writable: null,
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
    config,
  };
}

export async function GET() {
  return NextResponse.json(snapshot(), { headers: { 'Cache-Control': 'no-store' } });
}

export async function PUT(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (!origin || new URL(origin).origin !== req.nextUrl.origin) {
    return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  }

  try {
    const current = getServerControlConfig();
    const raw = await req.json();
    const safe = sanitizeServerControlConfig(raw, current);
    const config = setServerControlConfig(safe);
    return NextResponse.json({ ...snapshot(), config });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Unable to save server settings.' },
      { status: 400 }
    );
  }
}
