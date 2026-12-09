import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import {
  localOllamaErrorMessage,
  OLLAMA_LOCAL_BASE_URL,
  validateLocalModelName,
  validateLocalPrompt,
} from '@/lib/local-ai';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get('origin');
  if (!origin) return false;
  try { return new URL(origin).origin === req.nextUrl.origin; }
  catch { return false; }
}

function authorized(req: NextRequest): boolean {
  return hasValidAdminToken(req.headers.get('authorization'));
}

async function ollamaFetch(path: string, init?: RequestInit, timeoutMs = 5000): Promise<Response> {
  return fetch(`${OLLAMA_LOCAL_BASE_URL}${path}`, {
    ...init,
    signal: AbortSignal.timeout(timeoutMs),
    cache: 'no-store',
    headers: { 'Content-Type': 'application/json', ...(init?.headers || {}) },
  });
}

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: 'Local administrator token required.' }, { status: 403 });
  try {
    const response = await ollamaFetch('/api/tags');
    if (!response.ok) return NextResponse.json({ connected: false, models: [], error: `Ollama returned HTTP ${response.status}.` }, { status: 503 });
    const payload = await response.json() as { models?: Array<{ name?: string; size?: number; modified_at?: string; details?: { family?: string; parameter_size?: string; quantization_level?: string } }> };
    const models = (payload.models || []).filter((item) => typeof item.name === 'string').map((item) => ({
      name: item.name,
      size: Number.isFinite(item.size) ? item.size : 0,
      modifiedAt: item.modified_at || null,
      family: item.details?.family || null,
      parameterSize: item.details?.parameter_size || null,
      quantization: item.details?.quantization_level || null,
    }));
    return NextResponse.json({ connected: true, runtime: 'Ollama', baseUrl: OLLAMA_LOCAL_BASE_URL, models }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
  } catch (error) {
    return NextResponse.json({ connected: false, runtime: 'Ollama', models: [], error: localOllamaErrorMessage(error) }, { status: 503, headers: { 'Cache-Control': 'no-store, max-age=0' } });
  }
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: 'Local administrator token required.' }, { status: 403 });
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  try {
    const body = await req.json() as { action?: unknown; model?: unknown; prompt?: unknown; systemInstruction?: unknown };
    const model = validateLocalModelName(body.model);
    if (!model) return NextResponse.json({ error: 'Enter a valid Ollama model name (up to 128 characters).' }, { status: 400 });

    if (body.action === 'pull') {
      const response = await ollamaFetch('/api/pull', {
        method: 'POST',
        body: JSON.stringify({ model, stream: false }),
      }, 24 * 60 * 60 * 1000);
      const payload = await response.json().catch(() => ({})) as { status?: string; error?: string };
      if (!response.ok) return NextResponse.json({ error: payload.error || `Ollama model download failed (HTTP ${response.status}).` }, { status: 502 });
      return NextResponse.json({ ok: true, model, status: payload.status || 'success' });
    }

    if (body.action === 'generate') {
      const prompt = validateLocalPrompt(body.prompt);
      if (!prompt) return NextResponse.json({ error: 'Prompt is required and must be at most 12,000 characters.' }, { status: 400 });
      const systemInstruction = typeof body.systemInstruction === 'string' ? body.systemInstruction.trim().slice(0, 4000) : '';
      const response = await ollamaFetch('/api/chat', {
        method: 'POST',
        body: JSON.stringify({
          model,
          stream: false,
          messages: [
            ...(systemInstruction ? [{ role: 'system', content: systemInstruction }] : []),
            { role: 'user', content: prompt },
          ],
        }),
      }, 10 * 60 * 1000);
      const payload = await response.json().catch(() => ({})) as { message?: { content?: string }; error?: string };
      if (!response.ok) return NextResponse.json({ error: payload.error || `Ollama generation failed (HTTP ${response.status}).` }, { status: 502 });
      return NextResponse.json({ text: payload.message?.content || '', model, runtime: 'Ollama local' }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
    }

    return NextResponse.json({ error: 'Supported actions are pull and generate.' }, { status: 400 });
  } catch (error) {
    return NextResponse.json({ error: localOllamaErrorMessage(error) }, { status: 502 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: 'Local administrator token required.' }, { status: 403 });
  if (!sameOrigin(req)) return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  try {
    const body = await req.json() as { model?: unknown };
    const model = validateLocalModelName(body.model);
    if (!model) return NextResponse.json({ error: 'Enter a valid Ollama model name.' }, { status: 400 });
    const response = await ollamaFetch('/api/delete', {
      method: 'DELETE',
      body: JSON.stringify({ model }),
    });
    if (!response.ok) {
      const payload = await response.json().catch(() => ({})) as { error?: string };
      return NextResponse.json({ error: payload.error || `Ollama could not delete this model (HTTP ${response.status}).` }, { status: 502 });
    }
    return NextResponse.json({ ok: true, deleted: model });
  } catch (error) {
    return NextResponse.json({ error: localOllamaErrorMessage(error) }, { status: 502 });
  }
}
