import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_SERVER_CONTROL_CONFIG, sanitizeServerControlConfig } from '../lib/server-control';

test('server control config applies valid switches', () => {
  const result = sanitizeServerControlConfig({
    schedulerEnabled: false,
    dueRemindersEnabled: false,
    browserAssistanceRequested: true,
    maxQueueItems: 1200,
    publishLogRetention: 80,
  }, DEFAULT_SERVER_CONTROL_CONFIG);
  assert.equal(result.schedulerEnabled, false);
  assert.equal(result.dueRemindersEnabled, false);
  assert.equal(result.browserAssistanceRequested, true);
  assert.equal(result.maxQueueItems, 1200);
  assert.equal(result.publishLogRetention, 80);
});

test('server control config clamps numeric limits and rejects malformed values', () => {
  const result = sanitizeServerControlConfig({
    maxQueueItems: 999999,
    publishLogRetention: -2,
    schedulerEnabled: 'false',
  }, DEFAULT_SERVER_CONTROL_CONFIG);
  assert.equal(result.maxQueueItems, 5000);
  assert.equal(result.publishLogRetention, 10);
  assert.equal(result.schedulerEnabled, true);
});

test('server control config preserves current settings for invalid payloads', () => {
  assert.deepEqual(sanitizeServerControlConfig(null, DEFAULT_SERVER_CONTROL_CONFIG), DEFAULT_SERVER_CONTROL_CONFIG);
});

import { hasValidAdminToken } from '../lib/admin-auth';

test('admin bearer token validation rejects missing and wrong tokens', () => {
  const previous = process.env.PULSECRAFT_ADMIN_TOKEN;
  process.env.PULSECRAFT_ADMIN_TOKEN = 'test-secret-32-bytes-or-more';
  try {
    assert.equal(hasValidAdminToken(null), false);
    assert.equal(hasValidAdminToken('Bearer incorrect'), false);
    assert.equal(hasValidAdminToken('Bearer test-secret-32-bytes-or-more'), true);
    assert.equal(hasValidAdminToken('test-secret-32-bytes-or-more'), false);
  } finally {
    if (previous === undefined) delete process.env.PULSECRAFT_ADMIN_TOKEN;
    else process.env.PULSECRAFT_ADMIN_TOKEN = previous;
  }
});

test('admin token validation fails closed when no server token is configured', () => {
  const previous = process.env.PULSECRAFT_ADMIN_TOKEN;
  delete process.env.PULSECRAFT_ADMIN_TOKEN;
  try { assert.equal(hasValidAdminToken('Bearer anything'), false); }
  finally {
    if (previous !== undefined) process.env.PULSECRAFT_ADMIN_TOKEN = previous;
  }
});
