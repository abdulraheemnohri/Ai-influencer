import { NextRequest, NextResponse } from 'next/server';
import { formatGeminiError } from '@/lib/gemini';
import {
  getAiProvidersCatalog,
  ProviderConfigError,
  runWithAiProvider,
} from '@/lib/ai-providers';
import type { AiProviderId } from '@/lib/studio-types';
import { hasValidAdminToken } from '@/lib/admin-auth';

export async function GET() {
  return NextResponse.json({
    providers: await getAiProvidersCatalog(),
  }, { headers: { 'Cache-Control': 'no-store, max-age=0' } });
}

export async function POST(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Local administrator token required.' }, { status: 403 });
  }
  const origin = req.headers.get('origin');
  let sameOrigin = false;
  try { sameOrigin = Boolean(origin) && new URL(origin!).origin === req.nextUrl.origin; }
  catch { sameOrigin = false; }
  if (!sameOrigin) return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  const started = Date.now();
  try {
    const body = (await req.json()) as {
      providerId: AiProviderId;
      modelId?: string;
      prompt: string;
      systemInstruction?: string;
    };

    if (!body.providerId || !body.prompt?.trim()) {
      return NextResponse.json(
        { error: 'providerId and prompt are required.' },
        { status: 400 }
      );
    }

    const result = await runWithAiProvider({
      providerId: body.providerId,
      modelId: body.modelId,
      systemInstruction:
        body.systemInstruction?.trim() ||
        'You are PulseCraft, a sharp, concise social media strategist for digital creators.',
      prompt: body.prompt.trim(),
    });

    return NextResponse.json({
      text: result.text,
      providerId: result.providerId,
      modelId: result.modelId,
      latencyMs: Date.now() - started,
    });
  } catch (err) {
    if (err instanceof ProviderConfigError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
