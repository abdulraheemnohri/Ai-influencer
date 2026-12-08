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
      prompt: string;
      aspectRatio?: '16:9' | '9:16';
      duration?: string;
      resolution?: '360p' | '720p' | '1080p';
      sourceImage?: { data: string; mimeType: string } | null;
    };

    const prompt = (body.prompt || '').trim();
    if (!prompt) {
      return NextResponse.json({ error: 'Video prompt is required.' }, { status: 400 });
    }

    const aspectRatio = body.aspectRatio === '9:16' ? '9:16' : '16:9';
    const duration = body.duration || '6s';
    const resolution = body.resolution || '720p';

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const input: any = body.sourceImage?.data
      ? [
          {
            type: 'image',
            mime_type: body.sourceImage.mimeType || 'image/png',
            data: body.sourceImage.data,
          },
          {
            type: 'text',
            text: prompt,
          },
        ]
      : prompt;

    const interaction = await ai.interactions.create(
      {
        model: 'gemini-omni-1.2-flash',
        input,
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: 'video',
          aspect_ratio: aspectRatio,
          duration,
          resolution,
        },
      },
      { timeout: 300000 }
    );

    const videoPart = interaction.output_video;
    if (videoPart?.data) {
      const mime = videoPart.mime_type || 'video/mp4';
      return NextResponse.json({
        videoUrl: `data:${mime};base64,${videoPart.data}`,
        aspectRatio,
        duration,
      });
    }
    if (videoPart?.uri) {
      return NextResponse.json({
        videoUrl: videoPart.uri,
        aspectRatio,
        duration,
      });
    }

    return NextResponse.json(
      { error: 'Video generation completed without returning video data.' },
      { status: 500 }
    );
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
