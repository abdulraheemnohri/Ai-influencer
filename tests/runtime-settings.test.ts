import test from 'node:test';
import assert from 'node:assert/strict';
import { getRuntimeSettingStatuses } from '../lib/runtime-settings';

test('runtime settings return effective safe status without exposing secret values or paths', () => {
  const env = {
    PULSECRAFT_ADMIN_TOKEN: 'top-secret-token',
    PULSECRAFT_DATA_FILE: 'C:/private/path/state.json',
    PULSECRAFT_BROWSER_PROFILE_DIR: 'C:/private/profile',
    PULSECRAFT_WS_ALLOWED_ORIGINS: 'https://studio.example.com',
    PULSECRAFT_WS_MAX_CONNECTIONS: '99',
    PULSECRAFT_SCHEDULER_WORKER_ENABLED: 'true',
    PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK: 'true',
    PULSECRAFT_WS_ALLOW_NO_ORIGIN: 'false',
    PULSECRAFT_BROWSER_AUTOMATION_ENABLED: 'true',
    LINKEDIN_API_VERSION: '202611',
  } as unknown as NodeJS.ProcessEnv;

  const settings = getRuntimeSettingStatuses(env);
  const byName = new Map(settings.map((setting) => [setting.envVar, setting]));
  assert.equal(byName.get('PULSECRAFT_ADMIN_TOKEN')?.configured, true);
  assert.equal(byName.get('PULSECRAFT_SCHEDULER_WORKER_ENABLED')?.statusLabel, 'Enabled · single instance only');
  assert.equal(byName.get('PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK')?.statusTone, 'warning');
  assert.match(byName.get('PULSECRAFT_WS_MAX_CONNECTIONS')?.statusLabel || '', /^32 simultaneous sessions/);
  assert.equal(byName.get('PULSECRAFT_WS_ALLOWED_ORIGINS')?.statusLabel, 'Additional origins configured · values hidden');
  assert.equal(byName.get('LINKEDIN_API_VERSION')?.statusLabel, 'Effective version 202611');

  const serialized = JSON.stringify(settings);
  assert.equal(serialized.includes('top-secret-token'), false);
  assert.equal(serialized.includes('C:/private/path/state.json'), false);
  assert.equal(serialized.includes('C:/private/profile'), false);
  assert.equal(serialized.includes('studio.example.com'), false);
});

test('safe defaults remain disabled and do not silently enable privileged features', () => {
  const settings = new Map(getRuntimeSettingStatuses({} as NodeJS.ProcessEnv).map((setting) => [setting.envVar, setting]));
  assert.equal(settings.get('PULSECRAFT_ADMIN_TOKEN')?.configured, false);
  assert.equal(settings.get('PULSECRAFT_SCHEDULER_WORKER_ENABLED')?.statusLabel, 'Disabled · safe default');
  assert.equal(settings.get('PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK')?.statusLabel, 'Disabled · public HTTPS only');
  assert.equal(settings.get('PULSECRAFT_WS_ALLOW_NO_ORIGIN')?.statusLabel, 'Disabled · safe default');
  assert.equal(settings.get('PULSECRAFT_BROWSER_AUTOMATION_ENABLED')?.statusLabel, 'Disabled · safe default');
});
