import test from 'node:test';
import assert from 'node:assert/strict';
import { consumeLiveTicket, issueLiveTicket } from '../lib/live-tickets';

test('live tickets are cryptographically formatted, short-lived, and single-use', () => {
  const issued = issueLiveTicket(1_000);
  assert.match(issued.ticket, /^[a-f0-9]{64}$/);
  assert.equal(issued.expiresAt, 61_000);
  assert.equal(consumeLiveTicket(issued.ticket, 60_999), true);
  assert.equal(consumeLiveTicket(issued.ticket, 60_999), false);
});

test('expired, malformed, and unknown live tickets are rejected', () => {
  const expired = issueLiveTicket(1_000);
  assert.equal(consumeLiveTicket(expired.ticket, 61_000), false);
  assert.equal(consumeLiveTicket(expired.ticket, 1_000), false);
  assert.equal(consumeLiveTicket(undefined), false);
  assert.equal(consumeLiveTicket('not-a-ticket'), false);
  assert.equal(consumeLiveTicket('a'.repeat(64)), false);
});

test('live ticket issuance prunes expired tickets before enforcing capacity', () => {
  const expired = issueLiveTicket(100);
  const next = issueLiveTicket(100 + 60_001);
  assert.notEqual(next.ticket, expired.ticket);
  assert.equal(consumeLiveTicket(expired.ticket, 100 + 60_001), false);
  assert.equal(consumeLiveTicket(next.ticket, 100 + 60_001), true);
});
