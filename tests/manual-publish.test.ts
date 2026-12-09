import test from 'node:test';
import assert from 'node:assert/strict';
import type { ScheduledPost } from '../lib/studio-types';
import { buildManualPublishTransition } from '../lib/manual-publish';

function draft(overrides: Partial<ScheduledPost> = {}): ScheduledPost {
  return {
    id: 'post-1',
    platform: 'Instagram',
    title: 'Product launch',
    content: 'A launch announcement',
    hashtags: ['#launch'],
    mediaSpec: '4:5 image',
    scheduledAt: '2026-12-10T10:00',
    status: 'Ready',
    manualPublishState: 'awaiting_creator',
    manualPublishNotifiedAt: '2026-12-10T10:00:00.000Z',
    ...overrides,
  };
}

test('opened action records creator activity without changing publication status or creating a log', () => {
  const result = buildManualPublishTransition(draft(), 'post-1', 'opened', '2026-12-10T10:01:00.000Z');
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.transition.patch, { manualPublishState: 'opened' });
  assert.equal(result.transition.log, null);
});

test('confirm action marks Published only after explicit creator confirmation and writes an audit row', () => {
  const result = buildManualPublishTransition(draft({ manualPublishState: 'opened' }), 'post-1', 'confirm', '2026-12-10T10:05:00.000Z');
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.transition.patch, {
    status: 'Published',
    manualPublishState: 'confirmed',
    manualPublishConfirmedAt: '2026-12-10T10:05:00.000Z',
  });
  assert.equal(result.transition.log?.outcome, 'Published');
  assert.match(result.transition.log?.detail || '', /explicitly confirmed/i);
});

test('skip action records an explicit Skipped outcome and does not mark Published', () => {
  const result = buildManualPublishTransition(draft(), 'post-1', 'skip', '2026-12-10T10:06:00.000Z');
  assert.equal(result.ok, true);
  if (!result.ok) return;
  assert.deepEqual(result.transition.patch, { manualPublishState: 'skipped' });
  assert.equal(result.transition.log?.outcome, 'Skipped');
});

test('manual actions reject missing posts and posts not yet due for creator action', () => {
  assert.deepEqual(
    buildManualPublishTransition(undefined, 'missing', 'confirm', '2026-12-10T10:00:00.000Z'),
    { ok: false, status: 404, error: 'Scheduled post was not found.' },
  );
  const queued = buildManualPublishTransition(
    draft({ status: 'Queued', manualPublishState: undefined }),
    'post-1',
    'confirm',
    '2026-12-10T10:00:00.000Z',
  );
  assert.equal(queued.ok, false);
  if (!queued.ok) assert.equal(queued.status, 409);
});

test('manual actions reject repeat confirmation and skipped drafts', () => {
  const published = buildManualPublishTransition(
    draft({ status: 'Published', manualPublishState: 'confirmed' }),
    'post-1',
    'confirm',
    '2026-12-10T10:00:00.000Z',
  );
  assert.equal(published.ok, false);
  if (!published.ok) assert.equal(published.status, 409);

  const skipped = buildManualPublishTransition(
    draft({ manualPublishState: 'skipped' }),
    'post-1',
    'confirm',
    '2026-12-10T10:00:00.000Z',
  );
  assert.equal(skipped.ok, false);
  if (!skipped.ok) assert.match(skipped.error, /already been skipped/i);
});
