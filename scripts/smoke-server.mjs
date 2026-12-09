import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { mkdtempSync, rmSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import WebSocket from 'ws';

const port = Number(process.env.PULSECRAFT_SMOKE_PORT || 3187);
const dataDir = mkdtempSync(join(tmpdir(), 'pulsecraft-smoke-'));
const baseUrl = `http://127.0.0.1:${port}`;
const dataFile = join(dataDir, 'scheduler-state.json');
writeFileSync(dataFile, JSON.stringify({
  queue: [{
    id: 'smoke-due-post',
    platform: 'Instagram',
    title: 'Production scheduler smoke test',
    content: 'This test post must only enter creator approval.',
    hashtags: [],
    mediaSpec: '4:5 image',
    scheduledAt: '2026-01-01T10:00',
    status: 'Ready',
  }],
  projectConfig: { timezone: 'UTC', enforceDailyCaps: true },
  serverControl: { schedulerEnabled: true, dueRemindersEnabled: true },
}, null, 2));
const env = {
  ...process.env,
  NODE_ENV: 'production',
  PORT: String(port),
  APP_URL: baseUrl,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || 'ci-placeholder',
  PULSECRAFT_ADMIN_TOKEN: 'pulsecraft-smoke-admin-token',
  PULSECRAFT_DATA_FILE: dataFile,
  PULSECRAFT_SCHEDULER_WORKER_ENABLED: 'true',
};

const child = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
  cwd: process.cwd(),
  env,
  stdio: 'inherit',
  windowsHide: true,
});

let settled = false;
try {
  const deadline = Date.now() + 45_000;
  let healthy = false;

  while (Date.now() < deadline && !settled) {
    if (child.exitCode !== null) {
      throw new Error(`Production server exited before health check (code ${child.exitCode}).`);
    }
    try {
      const response = await fetch(`${baseUrl}/api/health`, { signal: AbortSignal.timeout(2500) });
      if (response.ok) {
        const body = await response.json();
        if (body.ok === true && body.runtime === 'nodejs') {
          healthy = true;
          break;
        }
      }
    } catch {
      // The server may still be preparing Next.js.
    }
    await delay(750);
  }

  if (!healthy) throw new Error('Production server did not pass /api/health within 45 seconds.');

  const rejectedStatus = await new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/live`, {
      headers: { Origin: 'https://not-allowed.invalid' },
    });
    const timeout = setTimeout(() => {
      ws.terminate();
      reject(new Error('WebSocket origin smoke test timed out.'));
    }, 5000);
    ws.once('unexpected-response', (_request, response) => {
      clearTimeout(timeout);
      response.resume();
      resolve(response.statusCode || 0);
    });
    ws.once('open', () => {
      clearTimeout(timeout);
      ws.close();
      reject(new Error('Cross-origin WebSocket request unexpectedly opened.'));
    });
    ws.once('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
  if (rejectedStatus !== 403) {
    throw new Error(`Untrusted WebSocket Origin should return HTTP 403, received ${rejectedStatus}.`);
  }

  const missingTicketStatus = await new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws/live`, {
      headers: { Origin: baseUrl },
    });
    const timeout = setTimeout(() => {
      ws.terminate();
      reject(new Error('WebSocket ticket smoke test timed out.'));
    }, 5000);
    ws.once('unexpected-response', (_request, response) => {
      clearTimeout(timeout);
      response.resume();
      resolve(response.statusCode || 0);
    });
    ws.once('open', () => {
      clearTimeout(timeout);
      ws.close();
      reject(new Error('WebSocket request without a ticket unexpectedly opened.'));
    });
    ws.once('error', (error) => {
      clearTimeout(timeout);
      reject(error);
    });
  });
  if (missingTicketStatus !== 401) {
    throw new Error(`Trusted WebSocket Origin without a single-use ticket should return HTTP 401, received ${missingTicketStatus}.`);
  }

  const unauthenticatedTicket = await fetch(`${baseUrl}/api/live/ticket`, {
    method: 'POST',
    headers: { Origin: baseUrl },
    signal: AbortSignal.timeout(5000),
  });
  if (unauthenticatedTicket.status !== 403) {
    throw new Error(`Live ticket endpoint should reject missing admin credentials with HTTP 403, received ${unauthenticatedTicket.status}.`);
  }

  const ticketResponse = await fetch(`${baseUrl}/api/live/ticket`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.PULSECRAFT_ADMIN_TOKEN}`,
      Origin: baseUrl,
    },
    signal: AbortSignal.timeout(5000),
  });
  const ticketData = await ticketResponse.json();
  if (
    !ticketResponse.ok ||
    typeof ticketData.ticket !== 'string' ||
    ticketData.ticket.length !== 64 ||
    ticketData.singleUse !== true ||
    ticketData.expiresInSeconds !== 60
  ) {
    throw new Error(`Admin-authorized live ticket endpoint returned HTTP ${ticketResponse.status}: ${JSON.stringify(ticketData)}`);
  }

  const control = await fetch(`${baseUrl}/api/server/control`, {
    headers: { Authorization: `Bearer ${env.PULSECRAFT_ADMIN_TOKEN}` },
    signal: AbortSignal.timeout(5000),
  });
  if (!control.ok) {
    throw new Error(`Server Control endpoint returned HTTP ${control.status}.`);
  }
  let snapshot = await control.json();
  if (snapshot.runtime !== 'nodejs' || snapshot.schedulerWorker?.running !== true) {
    throw new Error('Server Control snapshot is missing an active background scheduler worker.');
  }

  const deadlineForWorker = Date.now() + 10_000;
  let workerCompleted = false;
  while (Date.now() < deadlineForWorker) {
    const persisted = JSON.parse(readFileSync(dataFile, 'utf8'));
    const promoted = persisted.queue?.find((post) =>
      post.id === 'smoke-due-post' && post.manualPublishState === 'awaiting_creator'
    );
    const audit = persisted.publishLogs?.some((entry) => entry.postId === 'smoke-due-post');
    if (promoted && audit && snapshot.schedulerWorker.totalPromoted >= 1) {
      workerCompleted = true;
      break;
    }
    await delay(250);
    const refreshed = await fetch(`${baseUrl}/api/server/control`, {
      headers: { Authorization: `Bearer ${env.PULSECRAFT_ADMIN_TOKEN}` },
      signal: AbortSignal.timeout(3000),
    });
    if (refreshed.ok) snapshot = await refreshed.json();
  }
  if (!workerCompleted) {
    throw new Error('Background worker did not atomically persist due-post promotion and its audit row.');
  }

  console.info('[PulseCraft] Production server + background scheduler smoke test passed.');
} finally {
  settled = true;
  if (child.exitCode === null) {
    child.kill('SIGTERM');
    await Promise.race([
      new Promise((resolve) => child.once('exit', resolve)),
      delay(5000),
    ]);
    if (child.exitCode === null) child.kill('SIGKILL');
  }
  rmSync(dataDir, { recursive: true, force: true });
}
