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
      instruction?: string;
    };

    if (!body.data || !body.mimeType) {
      return NextResponse.json(
        { error: 'Audio base64 data and mimeType are required.' },
        { status: 400 }
      );
    }

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: body.mimeType,
              data: body.data,
            },
          },
          {
            text:
              body.instruction ||
              'Transcribe this creator audio cleanly with punctuation and speaker pauses.',
          },
        ],
      },
    });

    return NextResponse.json({
      transcript: response.text ?? '',
      model: 'gemini-3.5-transcribe',
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
