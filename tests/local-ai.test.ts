import test from 'node:test';
import assert from 'node:assert/strict';
import { localOllamaErrorMessage, OLLAMA_LOCAL_BASE_URL, validateLocalModelName, validateLocalPrompt } from '../lib/local-ai';

test('Ollama integration is pinned to loopback and validates model identifiers', () => {
  assert.equal(OLLAMA_LOCAL_BASE_URL, 'http://127.0.0.1:11434');
  assert.equal(validateLocalModelName('qwen2.5:0.5b'), 'qwen2.5:0.5b');
  assert.equal(validateLocalModelName('namespace/model:tag'), 'namespace/model:tag');
  assert.equal(validateLocalModelName('https://attacker.example'), null);
  assert.equal(validateLocalModelName('../secret'), null);
  assert.equal(validateLocalModelName('/api/delete'), null);
  assert.equal(validateLocalModelName(''), null);
});

test('local prompt validation enforces required content and size limit', () => {
  assert.equal(validateLocalPrompt('  Write a caption  '), 'Write a caption');
  assert.equal(validateLocalPrompt('  '), null);
  assert.equal(validateLocalPrompt('x'.repeat(12001)), null);
});

test('local runtime errors are actionable without exposing remote destinations', () => {
  assert.match(localOllamaErrorMessage(new Error('fetch failed')), /Install\/start Ollama/);
  assert.match(localOllamaErrorMessage(new Error('Other failure')), /Other failure/);
});
