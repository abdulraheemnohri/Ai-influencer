import { Type } from '@google/genai';
import { ai } from '@/lib/gemini';
import {
  PLATFORMS,
  PLATFORM_SPECS,
  type AdaptedPostVariant,
  type SocialPlatform,
} from '@/lib/studio-types';
import { getPrimaryPeakWindowLabel } from '@/lib/schedule-engine';

export interface GenerateVariationsInput {
  coreMessage: string;
  platforms?: SocialPlatform[];
  brandVoice?: string;
  referenceUrl?: string;
}

export interface GenerateVariationsResult {
  variants: AdaptedPostVariant[];
  model: string;
  usedUrlContext: boolean;
}

/**
 * Generates platform-specific social media variations from a single core message:
 * - X (Twitter): short, punchy tweets (<= 280 chars each) with sharp hashtags
 * - Instagram: visual-focused descriptions opening with a hook + media framing
 * - LinkedIn: professional, thought-leadership style posts with structured takeaways
 * - Plus tailored variations for any of the remaining 7 supported social platforms.
 */
export async function generatePlatformVariations(
  input: GenerateVariationsInput
): Promise<GenerateVariationsResult> {
  const coreMessage = (input.coreMessage || '').trim();
  if (!coreMessage) {
    throw new Error('Core message is required to generate platform variations.');
  }

  const targetPlatforms: SocialPlatform[] =
    Array.isArray(input.platforms) && input.platforms.length > 0
      ? input.platforms.filter((p): p is SocialPlatform => PLATFORMS.includes(p))
      : ['X', 'Instagram', 'LinkedIn'];

  if (targetPlatforms.length === 0) {
    throw new Error('Select at least one valid target platform.');
  }

  const brandVoice =
    input.brandVoice?.trim() ||
    'Editorial, high-craft creator voice with concise storytelling';

  let urlSummary = '';
  let usedUrlContext = false;

  if (input.referenceUrl?.trim()) {
    const urlRes = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Extract key product facts, hooks, and takeaways from this URL for a social media creator campaign: ${input.referenceUrl.trim()}`,
      config: {
        tools: [{ urlContext: {} }],
      },
    });
    if (urlRes.text) {
      urlSummary = `\n\nReference URL Context:\n${urlRes.text}`;
      usedUrlContext = true;
    }
  }

  const specList = targetPlatforms
    .map((p) => {
      const s = PLATFORM_SPECS[p];
      return `- ${p}: maxChars=${s.maxChars}, idealLength="${s.idealChars}", tone="${s.tone}", mediaRatio="${s.mediaRatio}", mediaFormat="${s.mediaFormat}", hashtagRule="${s.hashtagRule}", peakSlot="${getPrimaryPeakWindowLabel(p)}"`;
    })
    .join('\n');

  const prompt = `Take this single core message and generate tailored, platform-native social media variations for each requested platform.

Core Message / Campaign Brief:
${coreMessage}${urlSummary}

Influencer Voice: ${brandVoice}

Target Platform Specifications:
${specList}

Strict Platform-Specific Variation Rules:
- For "X" (Twitter): Generate short, punchy, high-signal tweets with crisp hashtags (1-2 tags max). Populate "threadParts" with 2 to 4 numbered tweets where EVERY single tweet is strictly <= 280 characters (including numbering like "1/3 " and hashtags), and set "content" to those tweets joined by blank lines.
- For "Instagram": Write a vivid, visual-focused description that opens with a scroll-stopping hook in the first 125 characters, paints what is seen on camera/carousel slides, includes a save/share CTA, and appends 3-5 niche hashtags. Populate "mediaSpec" with exact framing/ratio (e.g. "4:5 Portrait Carousel (1080x1350) — natural-light hero frame + breakdown slides").
- For "LinkedIn": Write a professional, thought-leadership style post (600-1,400 characters) using short executive paragraphs, clear numbered insights, credible framing, a discussion question CTA, and 3 industry hashtags.
- For TikTok, YouTube, Facebook, Threads, Pinterest, Snapchat, and Reddit: strictly respect each platform's maxChars, native tone, mediaRatio, mediaFormat, and hashtagRule.
- Set "bestTime" to a realistic peak traffic window matching the platform.`;

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      systemInstruction:
        'You are an expert multi-platform social media editor transforming one core creator message into native posts for Twitter/X, Instagram, LinkedIn, and short/long-form social channels.',
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            platform: { type: Type.STRING },
            headline: {
              type: Type.STRING,
              description: 'Short internal campaign headline or hook summary.',
            },
            content: {
              type: Type.STRING,
              description: 'Full platform-native post copy or joined X thread.',
            },
            threadParts: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description:
                'Short, punchy numbered tweets (strictly <= 280 chars each) when platform is X; empty array otherwise.',
            },
            hashtags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            mediaSpec: {
              type: Type.STRING,
              description:
                'Visual direction, aspect ratio, dimensions/duration, and shot format.',
            },
            toneSummary: {
              type: Type.STRING,
              description: 'How the voice and tone were adapted for this platform.',
            },
            bestTime: {
              type: Type.STRING,
              description: 'Recommended peak traffic posting window.',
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

  const rawParsed = JSON.parse((response.text ?? '[]').trim());
  const normalized = normalizePlatformVariations(
    Array.isArray(rawParsed) ? rawParsed : [],
    targetPlatforms
  );

  return {
    variants: normalized,
    model: 'gemini-4-hydrogen',
    usedUrlContext,
  };
}

export function normalizePlatformVariations(
  items: unknown[],
  requestedPlatforms: SocialPlatform[]
): AdaptedPostVariant[] {
  const result: AdaptedPostVariant[] = [];

  for (const raw of items) {
    if (!raw || typeof raw !== 'object') continue;
    const obj = raw as Record<string, unknown>;
    const rawPlatform = String(obj.platform || '').trim();
    const matchedPlatform =
      PLATFORMS.find(
        (p) => p.toLowerCase() === rawPlatform.toLowerCase()
      ) ||
      (rawPlatform.toLowerCase() === 'twitter' ? 'X' : undefined);

    if (!matchedPlatform) continue;

    const spec = PLATFORM_SPECS[matchedPlatform];
    const hashtags = Array.isArray(obj.hashtags)
      ? obj.hashtags
          .map((t) => String(t).trim())
          .filter(Boolean)
          .map((t) => (t.startsWith('#') ? t : `#${t.replace(/\s+/g, '')}`))
      : [];

    let threadParts = Array.isArray(obj.threadParts)
      ? obj.threadParts.map((p) => String(p).trim()).filter(Boolean)
      : [];

    let content = String(obj.content || '').trim();

    if (matchedPlatform === 'X') {
      if (threadParts.length === 0 && content) {
        threadParts = content
          .split(/\n{2,}/)
          .map((part) => part.trim())
          .filter(Boolean);
      }
      threadParts = threadParts.map((part) =>
        part.length > 280 ? `${part.slice(0, 277).trimEnd()}...` : part
      );
      if (threadParts.length > 0) {
        content = threadParts.join('\n\n');
      } else if (content.length > 280) {
        content = `${content.slice(0, 277).trimEnd()}...`;
      }
    } else if (content.length > spec.maxChars) {
      content = `${content.slice(0, spec.maxChars - 3).trimEnd()}...`;
    }

    result.push({
      platform: matchedPlatform,
      headline:
        String(obj.headline || '').trim() || `${matchedPlatform} Variation`,
      content,
      threadParts: matchedPlatform === 'X' ? threadParts : [],
      hashtags,
      mediaSpec:
        String(obj.mediaSpec || '').trim() ||
        `${spec.mediaRatio} · ${spec.mediaFormat}`,
      toneSummary: String(obj.toneSummary || '').trim() || spec.tone,
      bestTime:
        String(obj.bestTime || '').trim() ||
        getPrimaryPeakWindowLabel(matchedPlatform),
    });
  }

  // Ensure deterministic ordering matching user's selection
  return result.sort((a, b) => {
    const idxA = requestedPlatforms.indexOf(a.platform);
    const idxB = requestedPlatforms.indexOf(b.platform);
    return (idxA === -1 ? 99 : idxA) - (idxB === -1 ? 99 : idxB);
  });
}
