import { NextRequest, NextResponse } from 'next/server';
import { ai, formatGeminiError } from '@/lib/gemini';

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is not configured. Set it in Settings > Secrets.' },
        { status: 500 }
      );
    }

    const body = (await req.json()) as {
      data: string;
      mimeType: string;
      platform?: string;
      goal?: string;
    };

    if (!body.data || !body.mimeType) {
      return NextResponse.json(
        { error: 'Media base64 data and mimeType are required.' },
        { status: 400 }
      );
    }

    const isVideo = body.mimeType.startsWith('video/');
    const platform = body.platform || 'Instagram & TikTok';
    const goal =
      body.goal?.trim() ||
      (isVideo
        ? `Audit this video for ${platform}: evaluate the 0–3s hook, pacing, visual clarity, audio energy, retention drop-off risks, and write 3 optimized captions with hashtags.`
        : `Audit this image/thumbnail for ${platform}: evaluate stopping power, lighting/composition, subject focus, brand-deal readiness, and write 3 high-converting captions with alt text.`);

    const response = await ai.models.generateContent({
      model: 'gemini-4-neon',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: body.mimeType,
              data: body.data,
            },
          },
          { text: goal },
        ],
      },
    });

    return NextResponse.json({
      analysis: response.text ?? '',
      mediaType: isVideo ? 'video' : 'image',
      model: 'gemini-4-neon',
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
