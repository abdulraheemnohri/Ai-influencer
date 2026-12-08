import { NextRequest, NextResponse } from 'next/server';
import { ttsAi, formatGeminiError } from '@/lib/gemini';

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is not configured. Set it in Settings > Secrets.' },
        { status: 500 }
      );
    }

    const body = (await req.json()) as {
      mode: 'single' | 'dialogue';
      text?: string;
      style?: string;
      voiceName?: string;
      speakerA?: { name: string; voice: string; style: string; text: string };
      speakerB?: { name: string; voice: string; style: string; text: string };
    };

    if (body.mode === 'dialogue' && body.speakerA && body.speakerB) {
      const sA = body.speakerA;
      const sB = body.speakerB;
      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: `${sA.name}: ${sA.text}`,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                speechMetadata: { speaker: sA.name, style: sA.style } as any,
              },
              {
                text: `${sB.name}: ${sB.text}`,
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                speechMetadata: { speaker: sB.name, style: sB.style } as any,
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            multiSpeakerVoiceConfig: {
              speakerVoiceConfigs: [
                {
                  speaker: sA.name,
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: sA.voice || 'Puck' } },
                },
                {
                  speaker: sB.name,
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: sB.voice || 'Kore' } },
                },
              ],
            },
          },
        },
      });

      const base64Audio =
        response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (!base64Audio) {
        return NextResponse.json({ error: 'No audio generated.' }, { status: 500 });
      }
      return NextResponse.json({
        audioDataUrl: `data:audio/wav;base64,${base64Audio}`,
        model: 'gemini-3.8-flash-tts',
      });
    }

    const text = (body.text || '').trim();
    if (!text) {
      return NextResponse.json({ error: 'Script text is required.' }, { status: 400 });
    }

    const response = await ttsAi.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text,
              ...(body.style
                ? // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  { speechMetadata: { style: body.style } as any }
                : {}),
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: body.voiceName || 'Kore' },
          },
        },
      },
    });

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      return NextResponse.json({ error: 'No audio generated.' }, { status: 500 });
    }

    return NextResponse.json({
      audioDataUrl: `data:audio/wav;base64,${base64Audio}`,
      model: 'gemini-3.8-flash-lite-tts',
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
