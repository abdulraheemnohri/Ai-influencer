import test from 'node:test';
import assert from 'node:assert/strict';
import { scheduledInstant } from '../lib/scheduler-time';

test('converts Pakistan local schedule time to UTC instant', () => {
  assert.equal(
    new Date(scheduledInstant('2026-12-09T12:30', 'Asia/Karachi')).toISOString(),
    '2026-12-09T07:30:00.000Z'
  );
});

test('converts Los Angeles local time using winter offset', () => {
  assert.equal(
    new Date(scheduledInstant('2026-12-09T10:00', 'America/Los_Angeles')).toISOString(),
    '2026-12-09T18:00:00.000Z'
  );
});

test('keeps explicit timezone offsets unchanged', () => {
  assert.equal(
    scheduledInstant('2026-12-09T10:00:00+05:00', 'UTC'),
    Date.parse('2026-12-09T05:00:00.000Z')
  );
});

test('returns NaN for invalid schedule strings', () => {
  assert.equal(Number.isNaN(scheduledInstant('not-a-date', 'UTC')), true);
});
