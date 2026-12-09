import test from 'node:test';
import assert from 'node:assert/strict';
import { isAllowedWebSocketOrigin } from '../lib/ws-security';

test('allows an exact same-site application origin', () => {
  assert.equal(
    isAllowedWebSocketOrigin('https://studio.example.com', ['https://studio.example.com/']),
    true,
  );
});

test('rejects unrelated and malformed browser origins', () => {
  assert.equal(
    isAllowedWebSocketOrigin('https://evil.example', ['https://studio.example.com']),
    false,
  );
  assert.equal(
    isAllowedWebSocketOrigin('javascript:alert(1)', ['https://studio.example.com']),
    false,
  );
  assert.equal(
    isAllowedWebSocketOrigin('not-a-url', ['https://studio.example.com']),
    false,
  );
});

test('missing Origin is denied unless explicitly enabled for trusted native clients', () => {
  assert.equal(isAllowedWebSocketOrigin(undefined, ['https://studio.example.com']), false);
  assert.equal(isAllowedWebSocketOrigin(undefined, ['https://studio.example.com'], true), true);
});
