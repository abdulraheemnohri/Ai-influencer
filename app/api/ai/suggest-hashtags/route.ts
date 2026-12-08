import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import { ai, decisionsAi, formatGeminiError } from '@/lib/gemini';
import {
  PLATFORM_SPECS,
  type HashtagSuggestion,
  type ScheduledPostDecision,
  type SocialPlatform,
} from '@/lib/studio-types';

export async function POST(req: NextRequest) {
  try {
    if (!process.env.GEMINI_API_KEY) {
      return NextResponse.json(
        { error: 'GEMINI_API_KEY is not configured. Set it in Settings > Secrets.' },
        { status: 500 }
      );
    }

    const body = (await req.json()) as {
      platform: SocialPlatform;
      title?: string;
      content: string;
      brandVoice?: string;
    };

    const platform = body.platform || 'Instagram';
    const title = (body.title || '').trim();
    const content = (body.content || '').trim();
    const brandVoice =
      body.brandVoice?.trim() || 'Editorial, authentic creator voice';

    if (!content) {
      return NextResponse.json(
        { error: 'Post content is required to suggest hashtags.' },
        { status: 400 }
      );
    }

    const spec = PLATFORM_SPECS[platform];
    const hashtagRule = spec?.hashtagRule || '3-5 targeted tags';

    const prompt = `Suggest relevant, high-performing hashtags or discovery tags for this scheduled ${platform} post based directly on its content and creator voice.

Platform: ${platform}
Platform Hashtag Rule: ${hashtagRule}
Creator Voice: ${brandVoice}
Post Title: ${title || 'Untitled'}
Post Content:
${content}

Instructions:
- Generate 5 to 6 candidate hashtags starting with "#" (except if platform discourages hashtags, still provide topical discovery tags with "#" so the creator can pick or adapt).
- Categorize each as "Niche", "Discovery", or "Brand".
- Include a concise 1-sentence rationale explaining why it boosts reach or relevance for this exact content.
- Also indicate which subset of tags (recommendedCount matching "${hashtagRule}") works best right out of the box.`;

    const genRes = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: prompt,
      config: {
        systemInstruction:
          'You are a social media distribution strategist generating relevant, high-performing hashtags grounded strictly in the post content.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            suggestions: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  tag: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    description: 'One of: Niche, Discovery, Brand',
                  },
                  rationale: { type: Type.STRING },
                },
                required: ['tag', 'category', 'rationale'],
              },
            },
            recommendedTags: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: 'Optimal subset respecting the platform hashtagRule.',
            },
          },
          required: ['suggestions', 'recommendedTags'],
        },
      },
    });

    const parsed = JSON.parse((genRes.text ?? '{}').trim()) as {
      suggestions?: HashtagSuggestion[];
      recommendedTags?: string[];
    };

    const suggestions = Array.isArray(parsed.suggestions)
      ? parsed.suggestions.map((s) => ({
          tag: s.tag.startsWith('#') ? s.tag : `#${s.tag.replace(/\s+/g, '')}`,
          category: (['Niche', 'Discovery', 'Brand'].includes(s.category)
            ? s.category
            : 'Niche') as HashtagSuggestion['category'],
          rationale: s.rationale || '',
        }))
      : [];

    const recommendedHashtags = Array.isArray(parsed.recommendedTags)
      ? parsed.recommendedTags.map((t) =>
          t.startsWith('#') ? t : `#${t.replace(/\s+/g, '')}`
        )
      : suggestions.slice(0, 4).map((s) => s.tag);

    // Calibrated zero-output-token scoring & readiness check via Gemini Decision 1
    const hashtagFitCriteria = [
      'Generic or spammy hashtags unrelated to the post content.',
      'Somewhat relevant broad tags with high competition.',
      'Well-targeted topical tags aligned with the post.',
      'High-performing mix of niche intent and discovery tags tailored to platform norms.',
    ];

    const decisionRes = await decisionsAi.decisions.create({
      model: 'gemini-decision-1',
      input: [
        {
          type: 'text',
          text: JSON.stringify({
            platform,
            hashtag_rule: hashtagRule,
            title,
            content,
            suggested_hashtags: recommendedHashtags,
          }),
        },
      ],
      questions: {
        post_ready: {
          type: 'noul',
          instructions:
            'Is this social media post clear, engaging, and aligned with the target platform norms?',
          criteria: {
            true_description: 'Clear hook or value, appropriate tone, and clean tags.',
            false_description: 'Incomplete draft, off-platform style, or spammy tags.',
          },
        },
        hashtag_fit: {
          type: 'score',
          instructions:
            'How well do `suggested_hashtags` match the post content and `hashtag_rule`?',
          criteria: hashtagFitCriteria,
        },
        cta_strength: {
          type: 'choice',
          instructions: 'What kind of audience call-to-action does `content` have?',
          criteria: {
            strong_cta: 'Clear save, share, reply, question, or link action.',
            soft_engagement: 'Light conversational closing.',
            informational_only: 'Shares insight without prompting interaction.',
            needs_hook: 'Missing clear opening hook or takeaway.',
          },
        },
      },
    });

    if (!decisionRes.answers) {
      return NextResponse.json(
        { error: 'Decisions API returned no evaluation answers.' },
        { status: 400 }
      );
    }

    const readyAns = decisionRes.answers.post_ready;
    const fitAns = decisionRes.answers.hashtag_fit;
    const ctaAns = decisionRes.answers.cta_strength;

    const readyProb =
      readyAns?.type === 'noul' ? Math.round(readyAns.noul * 100) : 50;
    const tagFitScore =
      fitAns?.type === 'score'
        ? Math.round((fitAns.score / (hashtagFitCriteria.length - 1)) * 100)
        : 50;
    const ctaChoice = ctaAns?.type === 'choice' ? ctaAns.choice : 'soft_engagement';
    const confidence =
      ctaAns?.type === 'choice' ? Math.round(ctaAns.confidence * 100) : 75;

    const decisionCheck: ScheduledPostDecision = {
      ready: readyAns?.type === 'noul' ? readyAns.noul >= 0.55 : false,
      readyProb,
      tagFitScore,
      ctaChoice,
      confidence,
    };

    return NextResponse.json({
      suggestions,
      recommendedHashtags,
      decisionCheck,
      model: 'gemini-4-hydrogen + gemini-decision-1',
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
