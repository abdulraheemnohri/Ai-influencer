import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { Server } from 'node:http';
import {
  hasVerifiedWebhookPublication,
  isAllowedWebhookAddress,
  isExplicitPrivateWebhookAddress,
  parseWebhookUrl,
  postWebhookJson,
} from '../lib/webhook-security';

async function listen(server: Server): Promise<number> {
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolve());
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Test server did not bind a TCP port.');
  return address.port;
}

async function close(server: Server): Promise<void> {
  if (!server.listening) return;
  await new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeAllConnections();
  });
}

function enablePrivateWebhookTests(): () => void {
  const previous = process.env.PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK;
  process.env.PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK = 'true';
  return () => {
    if (previous === undefined) delete process.env.PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK;
    else process.env.PULSECRAFT_WEBHOOK_ALLOW_PRIVATE_NETWORK = previous;
  };
}

test('public IPv4 and globally routable IPv6 webhook destinations are allowed', () => {
  assert.equal(isAllowedWebhookAddress('8.8.8.8'), true);
  assert.equal(isAllowedWebhookAddress('1.1.1.1'), true);
  assert.equal(isAllowedWebhookAddress('2606:4700:4700::1111'), true);
});

test('private, loopback, link-local, carrier NAT, multicast and reserved IPs are blocked', () => {
  for (const address of [
    '0.0.0.0',
    '10.1.2.3',
    '100.64.0.1',
    '127.0.0.1',
    '169.254.169.254',
    '172.16.0.1',
    '192.168.1.1',
    '198.18.0.1',
    '224.0.0.1',
    '255.255.255.255',
    '::',
    '::1',
    '::ffff:127.0.0.1',
    'fc00::1',
    'fe80::1',
    'ff02::1',
    '2001:db8::1',
  ]) {
    assert.equal(isAllowedWebhookAddress(address), false, address);
  }
});

test('public webhooks require HTTPS on the standard port without embedded credentials', () => {
  assert.equal(parseWebhookUrl('https://hooks.example.com/workflow').protocol, 'https:');
  assert.throws(() => parseWebhookUrl('http://hooks.example.com/workflow'), /HTTPS/);
  assert.throws(() => parseWebhookUrl('https://hooks.example.com:8443/workflow'), /port 443/);
  assert.throws(() => parseWebhookUrl('https://user:pass@hooks.example.com/workflow'), /credentials/);
  assert.throws(() => parseWebhookUrl('https://hooks.example.com/workflow#token'), /fragments/);
  assert.throws(() => parseWebhookUrl('https://localhost/hook'), /reserved hostnames/);
  assert.throws(() => parseWebhookUrl('https://127.0.0.1/hook'), /Private.*IP/);
});

test('private webhook targets require an explicit opt-in', () => {
  assert.equal(
    parseWebhookUrl('http://127.0.0.1:5678/webhook', true).protocol,
    'http:',
  );
  assert.equal(isAllowedWebhookAddress('127.0.0.1', true), true);
  assert.equal(isAllowedWebhookAddress('10.24.1.4', true), true);
  assert.equal(isAllowedWebhookAddress('192.168.1.20', true), true);
  assert.equal(isAllowedWebhookAddress('100.75.1.4', true), true);
  assert.equal(isAllowedWebhookAddress('fc00::1', true), true);
  assert.equal(isAllowedWebhookAddress('8.8.8.8', true), true);
  assert.equal(isExplicitPrivateWebhookAddress('10.24.1.4'), true);
  assert.equal(isExplicitPrivateWebhookAddress('100.75.1.4'), true);
  assert.equal(isExplicitPrivateWebhookAddress('fc00::1'), true);
  assert.equal(isExplicitPrivateWebhookAddress('8.8.8.8'), false);
  // The opt-in does not permit cloud metadata, link-local, multicast,
  // unspecified, or reserved addresses.
  assert.equal(isAllowedWebhookAddress('169.254.169.254', true), false);
  assert.equal(isAllowedWebhookAddress('224.0.0.1', true), false);
  assert.equal(isAllowedWebhookAddress('0.0.0.0', true), false);
  assert.equal(isAllowedWebhookAddress('fe80::1', true), false);
  assert.equal(isAllowedWebhookAddress('ff02::1', true), false);
});

test('webhook request aborts as soon as response exceeds byte limit', async () => {
  const restoreEnv = enablePrivateWebhookTests();
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/plain' });
    response.end('x'.repeat(256));
  });
  try {
    const port = await listen(server);
    await assert.rejects(
      postWebhookJson(`http://127.0.0.1:${port}/hook`, { test: true }, 2_000, 32),
      /response exceeded the configured size limit/i,
    );
  } finally {
    await close(server);
    restoreEnv();
  }
});

test('webhook absolute deadline stops a receiver that continuously streams bytes', async () => {
  const restoreEnv = enablePrivateWebhookTests();
  const server = createServer((_request, response) => {
    response.writeHead(200, { 'Content-Type': 'text/plain' });
    response.write('start');
    const interval = setInterval(() => {
      if (!response.destroyed) response.write('still-streaming');
    }, 10);
    response.on('close', () => clearInterval(interval));
  });
  try {
    const port = await listen(server);
    const startedAt = Date.now();
    await assert.rejects(
      postWebhookJson(`http://127.0.0.1:${port}/stream`, { test: true }, 180, 16_384),
      /total time limit/i,
    );
    assert.ok(Date.now() - startedAt < 2_000, 'absolute deadline should terminate a streaming receiver promptly');
  } finally {
    await close(server);
    restoreEnv();
  }
});

test('only a successful JSON webhook receipt can establish publication', () => {
  const base = { status: 200, contentType: 'application/json', ok: true };
  assert.equal(
    hasVerifiedWebhookPublication({
      ...base,
      body: JSON.stringify({ published: true, platformPostId: 'post-123' }),
    }),
    true,
  );
  assert.equal(
    hasVerifiedWebhookPublication({
      ...base,
      body: JSON.stringify({ accepted: true, jobId: 'job-123' }),
    }),
    false,
  );
  assert.equal(
    hasVerifiedWebhookPublication({
      ...base,
      contentType: 'text/plain',
      body: JSON.stringify({ published: true, platformPostId: 'post-123' }),
    }),
    false,
  );
  assert.equal(
    hasVerifiedWebhookPublication({
      ...base,
      ok: false,
      body: JSON.stringify({ published: true, platformPostId: 'post-123' }),
    }),
    false,
  );
});
