import { NextRequest, NextResponse } from 'next/server';
import { formatGeminiError } from '@/lib/gemini';
import { generatePlatformVariations } from '@/lib/content-repurposer';
import { PLATFORMS, type SocialPlatform } from '@/lib/studio-types';

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is not configured. Set it in Settings > Secrets.' },
        { status: 500 }
      );
    }

    const body = (await req.json()) as {
      coreIdea?: string;
      coreMessage?: string;
      platforms?: SocialPlatform[];
      brandVoice?: string;
      referenceUrl?: string;
    };

    const coreMessage = (body.coreIdea || body.coreMessage || '').trim();
    const platforms = Array.isArray(body.platforms)
      ? body.platforms.filter((p): p is SocialPlatform => PLATFORMS.includes(p))
      : [];

    if (!coreMessage) {
      return NextResponse.json(
        { error: 'Core content idea or draft is required.' },
        { status: 400 }
      );
    }
    if (platforms.length === 0) {
      return NextResponse.json(
        { error: 'Select at least one target platform.' },
        { status: 400 }
      );
    }

    let cleanUrl: string | undefined;
    if (body.referenceUrl && body.referenceUrl.trim()) {
      try {
        const parsed = new URL(body.referenceUrl.trim());
        if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
          cleanUrl = parsed.toString();
        }
      } catch {
        return NextResponse.json(
          { error: 'Reference URL must be a valid http(s) URL.' },
          { status: 400 }
        );
      }
    }

    const result = await generatePlatformVariations({
      coreMessage,
      platforms,
      brandVoice: body.brandVoice,
      referenceUrl: cleanUrl,
    });

    return NextResponse.json({
      variants: result.variants,
      model: result.model,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
