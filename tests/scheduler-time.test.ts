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

test('converts Los Angeles local time using summer offset', () => {
  assert.equal(
    new Date(scheduledInstant('2026-07-09T10:00', 'America/Los_Angeles')).toISOString(),
    '2026-07-09T17:00:00.000Z'
  );
});

test('rejects a nonexistent local time during spring-forward', () => {
  assert.equal(Number.isNaN(scheduledInstant('2026-03-08T02:30', 'America/Los_Angeles')), true);
});

test('chooses the earlier instant for an ambiguous fall-back time', () => {
  assert.equal(
    new Date(scheduledInstant('2026-11-01T01:30', 'America/Los_Angeles')).toISOString(),
    '2026-11-01T08:30:00.000Z'
  );
});

test('keeps explicit timezone offsets unchanged', () => {
  assert.equal(
    scheduledInstant('2026-12-09T10:00:00+05:00', 'UTC'),
    Date.parse('2026-12-09T05:00:00.000Z')
  );
});

test('returns NaN for invalid schedule strings, calendar dates, and timezones', () => {
  assert.equal(Number.isNaN(scheduledInstant('not-a-date', 'UTC')), true);
  assert.equal(Number.isNaN(scheduledInstant('2026-02-30T10:00', 'UTC')), true);
  assert.equal(Number.isNaN(scheduledInstant('2026-12-09T10:00', 'Not/A_Timezone')), true);
});
