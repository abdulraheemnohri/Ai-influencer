import { GoogleGenAI } from '@google/genai';
import { hydrateLocalConfigIntoProcessEnv } from './local-vault';

hydrateLocalConfigIntoProcessEnv();

function makeLazyGeminiClient(apiVersion?: string): GoogleGenAI {
  let cachedKey: string | undefined;
  let cachedClient: GoogleGenAI | undefined;
  return new Proxy({} as GoogleGenAI, {
    get(_target, property) {
      const currentKey = process.env.GEMINI_API_KEY?.trim();
      if (!currentKey) {
        throw new Error('GEMINI_API_KEY is not configured. Add it in Local Settings → AI Providers.');
      }
      if (!cachedClient || cachedKey !== currentKey) {
        cachedKey = currentKey;
        cachedClient = new GoogleGenAI({
          apiKey: currentKey,
          ...(apiVersion ? { apiVersion } : {}),
          httpOptions: { headers: { 'User-Agent': 'PulseCraft-Local' } },
        });
      }
      const value = Reflect.get(cachedClient, property, cachedClient);
      return typeof value === 'function' ? value.bind(cachedClient) : value;
    },
  });
}

export const ai = makeLazyGeminiClient();
export const ttsAi = makeLazyGeminiClient('v1beta');
export const liveAi = makeLazyGeminiClient('v1beta');
export const decisionsAi = makeLazyGeminiClient('v1beta');

export function formatGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const anyErr = err as { status?: number; code?: number } | undefined;
  let status = typeof anyErr?.status === 'number' ? anyErr.status : 500;
  if (raw.includes('PERMISSION_DENIED') || raw.includes('403')) status = 403;
  else if (raw.includes('API_KEY_INVALID') || raw.includes('INVALID_ARGUMENT') || raw.includes('400')) status = 400;
  else if (raw.includes('RESOURCE_EXHAUSTED') || raw.includes('429')) status = 429;
  else if (raw.includes('NOT_FOUND') || raw.includes('404')) status = 404;

  if (status === 403 || raw.includes('API_KEY_INVALID')) {
    return {
      status,
      message: `${raw} — Check or select a billing-enabled API key in Settings > Secrets.`,
    };
  }
  if (status === 429) {
    return {
      status,
      message: `${raw} — Quota limit reached or model requires a paid API key in Settings > Secrets.`,
    };
  }
  return { status, message: raw };
}
