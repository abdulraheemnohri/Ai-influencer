import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizePlatformAuths } from '../lib/platform-policy';
import { DEFAULT_PLATFORM_AUTHS } from '../lib/studio-types';

test('rejects non-array policy payloads', () => {
  assert.equal(sanitizePlatformAuths({ platform: 'X' }, DEFAULT_PLATFORM_AUTHS), null);
});

test('does not allow a browser payload to forge a connected state or connector secret', () => {
  const x = sanitizePlatformAuths([{
    platform: 'X',
    status: 'Connected (OAuth)',
    connectorMode: 'webhook',
    webhookUrl: 'https://attacker.invalid/collect?token=secret',
    approvalMode: 'Auto-Queue',
  }], DEFAULT_PLATFORM_AUTHS)!.find((item) => item.platform === 'X')!;

  assert.equal(x.status, 'Delegated Workspace');
  assert.equal(x.connectorMode, undefined);
  assert.equal(x.webhookUrl, undefined);
  assert.equal(x.approvalMode, 'Auto-Queue');
});

test('allows an explicit revocation and clamps numeric caps', () => {
  const x = sanitizePlatformAuths([{
    platform: 'X',
    status: 'Revoked',
    dailyPostCap: 999999,
    hourlyReplyCap: -4,
    allowWorkflowPublish: false,
  }], DEFAULT_PLATFORM_AUTHS)!.find((item) => item.platform === 'X')!;

  assert.equal(x.status, 'Revoked');
  assert.equal(x.dailyPostCap, 1000);
  assert.equal(x.hourlyReplyCap, 0);
  assert.equal(x.allowWorkflowPublish, false);
});

test('ignores unknown platform entries and preserves server records', () => {
  const result = sanitizePlatformAuths([{ platform: 'NotAPlatform', status: 'Revoked' }], DEFAULT_PLATFORM_AUTHS)!;
  assert.equal(result.length, DEFAULT_PLATFORM_AUTHS.length);
  assert.deepEqual(result, DEFAULT_PLATFORM_AUTHS);
});
