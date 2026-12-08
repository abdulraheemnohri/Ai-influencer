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
      mode?: 'clip' | 'pro';
      image?: { data: string; mimeType: string } | null;
    };

    const prompt = (body.prompt || '').trim();
    if (!prompt) {
      return NextResponse.json({ error: 'Music prompt is required.' }, { status: 400 });
    }

    const model =
      body.mode === 'pro' ? 'lyria-3-pro-preview' : 'lyria-3-clip-preview';

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const contents: any = body.image?.data
      ? {
          parts: [
            { text: prompt },
            {
              inlineData: {
                data: body.image.data,
                mimeType: body.image.mimeType || 'image/jpeg',
              },
            },
          ],
        }
      : prompt;

    const responseStream = await ai.models.generateContentStream({
      model,
      contents,
    });

    const audioChunks: Buffer[] = [];
    let lyrics = '';
    let mimeType = 'audio/mpeg';

    for await (const chunk of responseStream) {
      const parts = chunk.candidates?.[0]?.content?.parts;
      if (!parts) continue;
      for (const part of parts) {
        if (part.inlineData?.data) {
          if (audioChunks.length === 0 && part.inlineData.mimeType) {
            mimeType = part.inlineData.mimeType;
          }
          audioChunks.push(Buffer.from(part.inlineData.data, 'base64'));
        }
        if (part.text) {
          lyrics += part.text;
        }
      }
    }

    if (audioChunks.length === 0) {
      return NextResponse.json(
        { error: 'Music stream finished without audio chunks.' },
        { status: 500 }
      );
    }

    const audioBase64 = Buffer.concat(audioChunks).toString('base64');
    return NextResponse.json({
      audioDataUrl: `data:${mimeType};base64,${audioBase64}`,
      lyrics: lyrics.trim(),
      model,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
