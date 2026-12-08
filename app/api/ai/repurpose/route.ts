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
      coreMessage?: string;
      coreIdea?: string;
      platforms?: SocialPlatform[];
      brandVoice?: string;
      referenceUrl?: string;
    };

    const coreMessage = (body.coreMessage || body.coreIdea || '').trim();
    if (!coreMessage) {
      return NextResponse.json(
        { error: 'coreMessage is required to generate platform variations.' },
        { status: 400 }
      );
    }

    // Validate referenceUrl if provided
    let cleanUrl: string | undefined;
    if (body.referenceUrl && body.referenceUrl.trim()) {
      try {
        const parsed = new URL(body.referenceUrl.trim());
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          return NextResponse.json(
            { error: 'Reference URL must start with http:// or https://.' },
            { status: 400 }
          );
        }
        cleanUrl = parsed.toString();
      } catch {
        return NextResponse.json(
          { error: 'Invalid reference URL format.' },
          { status: 400 }
        );
      }
    }

    const platforms: SocialPlatform[] =
      Array.isArray(body.platforms) && body.platforms.length > 0
        ? body.platforms.filter((p): p is SocialPlatform => PLATFORMS.includes(p))
        : ['X', 'Instagram', 'LinkedIn'];

    const result = await generatePlatformVariations({
      coreMessage,
      platforms,
      brandVoice: body.brandVoice,
      referenceUrl: cleanUrl,
    });

    return NextResponse.json(result);
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
