import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import { ai, formatGeminiError } from '@/lib/gemini';
import { PLATFORM_SPECS, type SocialPlatform } from '@/lib/studio-types';

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is not configured. Set it in Settings > Secrets.' },
        { status: 500 }
      );
    }

    const body = (await req.json()) as {
      coreIdea: string;
      platforms: SocialPlatform[];
      brandVoice?: string;
      referenceUrl?: string;
    };

    const coreIdea = (body.coreIdea || '').trim();
    const platforms = Array.isArray(body.platforms) ? body.platforms : [];
    if (!coreIdea) {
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

    const brandVoice =
      body.brandVoice?.trim() ||
      'Editorial, concise, authentic creator voice';

    let urlSummary = '';
    if (body.referenceUrl?.trim()) {
      const urlRes = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Extract key product facts, hooks, and takeaways from this URL for a social media creator campaign: ${body.referenceUrl.trim()}`,
        config: {
          tools: [{ urlContext: {} }],
        },
      });
      urlSummary = urlRes.text ? `\n\nReference URL Context:\n${urlRes.text}` : '';
    }

    const specList = platforms
      .map((p) => {
        const s = PLATFORM_SPECS[p];
        if (!s) return `${p}: standard social post`;
        return `- ${p}: maxChars=${s.maxChars}, idealLength="${s.idealChars}", tone="${s.tone}", mediaRatio="${s.mediaRatio}", mediaFormat="${s.mediaFormat}", hashtagRule="${s.hashtagRule}"`;
      })
      .join('\n');

    const prompt = `Adapt the following core creator idea into native, platform-specific social media posts for each requested platform.

Core Idea / Campaign Brief:
${coreIdea}${urlSummary}

Influencer Voice: ${brandVoice}

Target Platform Specifications:
${specList}

Strict Formatting Rules:
- For "X" (Twitter): You MUST split the post into a multi-tweet numbered thread in "threadParts" (3 to 5 tweets, EVERY tweet strictly <= 280 characters including numbering like "1/4 "), and join them with blank lines in "content".
- For "Instagram": Lead with a scroll-stopping hook in the first 125 characters, use clean line breaks, stay under 2,200 characters, and include 3-5 niche hashtags.
- For "LinkedIn": Write an executive, insight-driven post (600-1,400 chars) with short paragraphs and a discussion question CTA.
- For every other selected platform (TikTok, YouTube, Facebook, Threads, Pinterest, Snapchat, Reddit), strictly respect its maxChars, tone, mediaSpec, and hashtagRule.
- Populate "mediaSpec" with exact aspect ratio and asset guidance (e.g., "4:5 Portrait Carousel (1080x1350)" or "9:16 Vertical Reel, 30s").`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a multi-platform social media editor adapting one core idea into platform-native copy, length, tone, and media specifications.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              platform: { type: Type.STRING },
              headline: {
                type: Type.STRING,
                description: 'Short internal title or post hook summary.',
              },
              content: {
                type: Type.STRING,
                description: 'Full adapted post copy or joined X thread.',
              },
              threadParts: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description:
                  'Individual numbered tweets (<= 280 chars each) when platform is X; empty array otherwise.',
              },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              mediaSpec: {
                type: Type.STRING,
                description:
                  'Exact aspect ratio, dimensions/duration, and visual format requirement.',
              },
              toneSummary: {
                type: Type.STRING,
                description: 'How the tone was adapted for this platform.',
              },
              bestTime: {
                type: Type.STRING,
                description: 'Recommended posting window (e.g., "Tue 11:30 AM").',
              },
            },
            required: [
              'platform',
              'headline',
              'content',
              'threadParts',
              'hashtags',
              'mediaSpec',
              'toneSummary',
              'bestTime',
            ],
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '[]').trim());
    return NextResponse.json({
      variants: Array.isArray(parsed) ? parsed : [],
      model: 'gemini-4-hydrogen',
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
