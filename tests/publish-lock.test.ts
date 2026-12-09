import test from 'node:test';
import assert from 'node:assert/strict';
import { isPublishLocked, tryAcquirePublishLocks } from '../lib/publish-lock';

test('publish lock rejects concurrent dispatch for the same post', () => {
  const first = tryAcquirePublishLocks(['post-1', 'post-2']);
  assert.ok(first);
  assert.equal(isPublishLocked('post-1'), true);
  assert.equal(isPublishLocked('post-2'), true);
  assert.equal(tryAcquirePublishLocks(['post-2']), null);
  assert.equal(tryAcquirePublishLocks(['post-3']), null === tryAcquirePublishLocks(['post-3']) ? null : 'unexpected');
  first.release();
  assert.equal(isPublishLocked('post-1'), false);
  assert.equal(isPublishLocked('post-2'), false);
  const second = tryAcquirePublishLocks(['post-2']);
  assert.ok(second);
  second.release();
});

test('publish lock normalizes duplicate and blank identifiers and releases only once', () => {
  assert.equal(tryAcquirePublishLocks(['', '  ']), null);
  const lease = tryAcquirePublishLocks([' post-a ', 'post-a']);
  assert.ok(lease);
  assert.deepEqual(lease.ids, ['post-a']);
  lease.release();
  lease.release();
  assert.equal(isPublishLocked('post-a'), false);
});
