import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_LINKEDIN_API_VERSION, resolveLinkedInApiVersion } from '../lib/linkedin-version';

test('LinkedIn Marketing API defaults to the current configured version', () => {
  assert.equal(DEFAULT_LINKEDIN_API_VERSION, '202611');
  assert.equal(resolveLinkedInApiVersion(undefined), '202611');
  assert.equal(resolveLinkedInApiVersion(''), '202611');
});

test('LinkedIn API version accepts only six-digit year/month values', () => {
  assert.equal(resolveLinkedInApiVersion('202610'), '202610');
  assert.equal(resolveLinkedInApiVersion(' 202609 '), '202609');
  assert.equal(resolveLinkedInApiVersion('2026-11'), '202611');
  assert.equal(resolveLinkedInApiVersion('v202611'), '202611');
  assert.equal(resolveLinkedInApiVersion('202613'), '202611');
  assert.equal(resolveLinkedInApiVersion('202600'), '202611');
});
