export const OLLAMA_LOCAL_BASE_URL = 'http://127.0.0.1:11434';

export function validateLocalModelName(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const model = value.trim();
  if (!model || model.length > 128 || model.startsWith('/') || model.includes('..')) return null;
  const parts = model.split('/');
  if (parts.length > 2) return null;
  const validPart = /^[a-zA-Z0-9][a-zA-Z0-9._-]*(?::[a-zA-Z0-9][a-zA-Z0-9._-]*)?$/;
  if (parts.some((part) => !validPart.test(part))) return null;
  return model;
}

export function validateLocalPrompt(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const prompt = value.trim();
  if (!prompt || prompt.length > 12000) return null;
  return prompt;
}

export function localOllamaErrorMessage(error: unknown): string {
  if (error instanceof Error && error.name === 'TimeoutError') {
    return 'Ollama did not respond in time. Check that the local Ollama service is running.';
  }
  if (error instanceof Error && /fetch failed|ECONNREFUSED|ENOTFOUND/i.test(error.message)) {
    return 'Cannot connect to Ollama at 127.0.0.1:11434. Install/start Ollama, then refresh.';
  }
  return error instanceof Error ? error.message.slice(0, 500) : 'Local AI request failed.';
}
