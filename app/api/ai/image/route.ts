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
      model?: 'gemini-nano-banana-2.1' | 'gemini-3-pro-image';
      aspectRatio?: string;
      imageSize?: '1K' | '2K' | '4K';
      useWebSearch?: boolean;
      sourceImage?: { data: string; mimeType: string } | null;
    };

    const prompt = (body.prompt || '').trim();
    if (!prompt) {
      return NextResponse.json({ error: 'Image prompt is required.' }, { status: 400 });
    }

    const model =
      body.model === 'gemini-3-pro-image'
        ? 'gemini-3-pro-image'
        : 'gemini-nano-banana-2.1';
    const aspectRatio = body.aspectRatio || '1:1';
    const imageSize = body.imageSize || '1K';

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const parts: any[] = [];
    if (body.sourceImage?.data && body.sourceImage?.mimeType) {
      parts.push({
        inlineData: {
          data: body.sourceImage.data,
          mimeType: body.sourceImage.mimeType,
        },
      });
    }
    parts.push({ text: prompt });

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const config: Record<string, any> = {
      imageConfig: {
        aspectRatio,
        imageSize,
      },
    };

    if (body.useWebSearch) {
      config.tools = [
        {
          googleSearch: {
            searchTypes: {
              webSearch: {},
              ...(model === 'gemini-nano-banana-2.1' ? { imageSearch: {} } : {}),
            },
          },
        },
      ];
    }

    const response = await ai.models.generateContent({
      model,
      contents: { parts },
      config,
    });

    let imageUrl: string | null = null;
    let text = '';

    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data && !imageUrl) {
        const mime = part.inlineData.mimeType || 'image/png';
        imageUrl = `data:${mime};base64,${part.inlineData.data}`;
      } else if (part.text) {
        text += part.text;
      }
    }

    if (!imageUrl) {
      return NextResponse.json(
        { error: text || 'No image was returned by the model.' },
        { status: 500 }
      );
    }

    return NextResponse.json({
      imageUrl,
      text,
      model,
      aspectRatio,
      imageSize,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
