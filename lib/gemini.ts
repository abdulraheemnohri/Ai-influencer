import { GoogleGenAI } from '@google/genai';

const apiKey = process.env.GEMINI_API_KEY;

export const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Gemini 3.8 TTS (speechMetadata & speechConfig require v1beta)
export const ttsAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Live API (BidiGenerateContent & /voices)
export const liveAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Dedicated v1beta client for Decisions API (gemini-decision-1)
export const decisionsAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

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
