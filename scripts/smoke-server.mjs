import { spawn } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const port = Number(process.env.PULSECRAFT_SMOKE_PORT || 3187);
const dataDir = mkdtempSync(join(tmpdir(), 'pulsecraft-smoke-'));
const baseUrl = `http://127.0.0.1:${port}`;
const env = {
  ...process.env,
  NODE_ENV: 'production',
  PORT: String(port),
  APP_URL: baseUrl,
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || 'ci-placeholder',
  PULSECRAFT_ADMIN_TOKEN: 'pulsecraft-smoke-admin-token',
  PULSECRAFT_DATA_FILE: join(dataDir, 'scheduler-state.json'),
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

  const control = await fetch(`${baseUrl}/api/server/control`, {
    headers: { Authorization: `Bearer ${env.PULSECRAFT_ADMIN_TOKEN}` },
    signal: AbortSignal.timeout(5000),
  });
  if (!control.ok) {
    throw new Error(`Server Control endpoint returned HTTP ${control.status}.`);
  }
  const snapshot = await control.json();
  if (snapshot.runtime !== 'nodejs' || typeof snapshot.schedulerWorker?.running !== 'boolean') {
    throw new Error('Server Control snapshot is missing runtime or scheduler worker diagnostics.');
  }

  console.info('[PulseCraft] Production server smoke test passed.');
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
