import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PLATFORM_AUTHS } from '../lib/studio-types';
import type { PlatformAuthRecord, ScheduledPost } from '../lib/studio-types';
import { selectDuePostIds, workspaceDayKey } from '../lib/scheduler-worker-policy';
import { getSchedulerWorkerStatus, startSchedulerWorker, stopSchedulerWorker } from '../lib/scheduler-worker';

function post(overrides: Partial<ScheduledPost> = {}): ScheduledPost {
  return {
    id: 'post-1',
    platform: 'Instagram',
    title: 'Test post',
    content: 'A test caption',
    hashtags: [],
    mediaSpec: '4:5 image',
    scheduledAt: '2026-12-10T06:30',
    status: 'Ready',
    ...overrides,
  };
}

function instagramAuth(overrides: Partial<PlatformAuthRecord> = {}): PlatformAuthRecord {
  const base = DEFAULT_PLATFORM_AUTHS.find((item) => item.platform === 'Instagram')!;
  return { ...base, ...overrides };
}

test('workspaceDayKey uses the configured timezone for explicit UTC timestamps', () => {
  assert.equal(
    workspaceDayKey('2026-12-09T19:30:00Z', 'Asia/Karachi'),
    '2026-12-10',
  );
});

test('worker selects only due Ready posts with publish permission', () => {
  const queue = [
    post({ id: 'due' }),
    post({ id: 'future', scheduledAt: '2026-12-10T10:30' }),
    post({ id: 'queued', status: 'Queued' }),
    post({ id: 'already-waiting', manualPublishState: 'awaiting_creator' }),
    post({ id: 'skipped', manualPublishState: 'skipped' }),
  ];
  const auth = instagramAuth({ allowWorkflowPublish: true, approvalMode: 'Require Approval' });
  const selected = selectDuePostIds(
    queue,
    [auth],
    'Asia/Karachi',
    true,
    Date.parse('2026-12-10T02:00:00Z'),
  );
  assert.deepEqual(selected, ['due']);
});

test('daily caps are grouped by workspace-local day rather than UTC date', () => {
  const queue = [
    post({
      id: 'already-published',
      status: 'Published',
      scheduledAt: '2026-12-09T19:30:00Z',
    }),
    post({ id: 'due' }),
  ];
  const auth = instagramAuth({ dailyPostCap: 1 });
  const selected = selectDuePostIds(
    queue,
    [auth],
    'Asia/Karachi',
    true,
    Date.parse('2026-12-10T02:00:00Z'),
  );
  assert.deepEqual(selected, []);
});

test('daily caps can be explicitly disabled without bypassing other gates', () => {
  const queue = [
    post({
      id: 'already-published',
      status: 'Published',
      scheduledAt: '2026-12-09T19:30:00Z',
    }),
    post({ id: 'due' }),
  ];
  const auth = instagramAuth({ dailyPostCap: 1 });
  const selected = selectDuePostIds(
    queue,
    [auth],
    'Asia/Karachi',
    false,
    Date.parse('2026-12-10T02:00:00Z'),
  );
  assert.deepEqual(selected, ['due']);
});

test('revoked, read-only, and explicitly disallowed platforms are blocked', () => {
  const queue = [post({ id: 'revoked' }), post({ id: 'read-only' }), post({ id: 'disallowed' })];
  const auths = [
    instagramAuth({ status: 'Revoked' }),
    instagramAuth({ approvalMode: 'Read-Only Monitor' }),
    instagramAuth({ allowWorkflowPublish: false }),
  ];
  // Duplicate platform rows are not valid in real config; use one policy per
  // platform to isolate the independent gates through the platform type.
  const separatePlatforms = queue.map((item, index) => ({
    ...item,
    platform: (['Instagram', 'TikTok', 'YouTube'] as const)[index],
  }));
  const separateAuths = [
    auths[0],
    { ...auths[1], platform: 'TikTok' as const },
    { ...auths[2], platform: 'YouTube' as const },
  ];
  assert.deepEqual(
    selectDuePostIds(
      separatePlatforms,
      separateAuths,
      'Asia/Karachi',
      true,
      Date.parse('2026-12-10T02:00:00Z'),
    ),
    [],
  );
});

test('invalid timezone or malformed schedule fails closed', () => {
  assert.equal(workspaceDayKey('2026-12-10T06:30', 'Not/A_Zone'), null);
  assert.deepEqual(
    selectDuePostIds(
      [post({ scheduledAt: 'not-a-date' })],
      [instagramAuth()],
      'Not/A_Zone',
      true,
      Date.now(),
    ),
    [],
  );
});


test('background worker remains disabled unless the single-instance opt-in is set', () => {
  const previous = process.env.PULSECRAFT_SCHEDULER_WORKER_ENABLED;
  delete process.env.PULSECRAFT_SCHEDULER_WORKER_ENABLED;
  stopSchedulerWorker();
  try {
    startSchedulerWorker();
    const status = getSchedulerWorkerStatus();
    assert.equal(status.enabled, false);
    assert.equal(status.running, false);
  } finally {
    stopSchedulerWorker();
    if (previous === undefined) delete process.env.PULSECRAFT_SCHEDULER_WORKER_ENABLED;
    else process.env.PULSECRAFT_SCHEDULER_WORKER_ENABLED = previous;
  }
});
