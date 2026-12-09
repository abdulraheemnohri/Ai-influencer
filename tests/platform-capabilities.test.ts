import test from 'node:test';
import assert from 'node:assert/strict';
import { PLATFORMS } from '../lib/studio-types';
import { PLATFORM_PUBLISH_CAPABILITIES } from '../lib/platform-capabilities';

test('every supported platform exposes an explicit publishing capability', () => {
  assert.deepEqual(
    Object.keys(PLATFORM_PUBLISH_CAPABILITIES).sort(),
    [...PLATFORMS].sort(),
  );

  for (const platform of PLATFORMS) {
    const capability = PLATFORM_PUBLISH_CAPABILITIES[platform];
    assert.ok(capability.label.trim(), platform + ' label');
    assert.ok(capability.detail.trim(), platform + ' detail');
    assert.equal(typeof capability.automated, 'boolean');
    assert.equal(typeof capability.requiresMedia, 'boolean');
  }
});

test('only implemented direct text adapters are marked automated', () => {
  const automated = PLATFORMS.filter(
    (platform) => PLATFORM_PUBLISH_CAPABILITIES[platform].automated,
  ).sort();
  assert.deepEqual(automated, ['LinkedIn', 'Threads', 'X']);

  for (const platform of PLATFORMS.filter((item) => !automated.includes(item))) {
    assert.match(
      PLATFORM_PUBLISH_CAPABILITIES[platform].detail,
      /creator|manual|upload|adapter/i,
    );
  }
});

test('media-first platforms disclose that their media adapter is still required', () => {
  for (const platform of ['Instagram', 'TikTok', 'YouTube', 'Facebook', 'Pinterest', 'Snapchat'] as const) {
    const capability = PLATFORM_PUBLISH_CAPABILITIES[platform];
    assert.equal(capability.mode, 'media_upload_required');
    assert.equal(capability.requiresMedia, true);
    assert.equal(capability.automated, false);
  }
});
