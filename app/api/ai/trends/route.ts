import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import { ai, decisionsAi, formatGeminiError } from '@/lib/gemini';
import type { SocialPlatform, TrendingTopic } from '@/lib/studio-types';

interface RawTrendItem {
  title: string;
  category: string;
  summary: string;
  suggestedHook: string;
  recommendedFormat: string;
  hashtags: string[];
}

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
      niche?: string;
    };

    const platform = body.platform || 'Instagram';
    const niche = body.niche?.trim() || 'creator economy, tech gear, lifestyle, and digital media';

    // Step 1: Real-time Google Search grounding on free-tier gemini-4-hydrogen
    const searchRes = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Find the top 5 real-time trending topics, content formats, viral discussions, or cultural moments happening right now on ${platform} related to ${niche}. Include concrete details about why each trend is gaining traction now.`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const groundingChunks =
      searchRes.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
    const sources: Array<{ uri: string; title: string }> = [];
    const seenUris = new Set<string>();
    for (const chunk of groundingChunks) {
      if (chunk.web?.uri && !seenUris.has(chunk.web.uri)) {
        seenUris.add(chunk.web.uri);
        sources.push({
          uri: chunk.web.uri,
          title: chunk.web.title || chunk.web.uri,
        });
      }
    }

    const groundedBrief = searchRes.text?.trim() || '';
    if (!groundedBrief) {
      return NextResponse.json(
        { error: 'Live search returned empty trend results.' },
        { status: 502 }
      );
    }

    // Step 2: Structure the live grounded findings into clean trend cards
    const structureRes = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: `Convert these live ${platform} trend search findings into 5 structured social media trend cards.

Platform: ${platform}
Focus Niche: ${niche}

Live Grounded Findings:
${groundedBrief}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              category: { type: Type.STRING },
              summary: { type: Type.STRING },
              suggestedHook: { type: Type.STRING },
              recommendedFormat: { type: Type.STRING },
              hashtags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'title',
              'category',
              'summary',
              'suggestedHook',
              'recommendedFormat',
              'hashtags',
            ],
          },
        },
      },
    });

    const rawTrends = JSON.parse(
      (structureRes.text ?? '[]').trim()
    ) as RawTrendItem[];

    const trendList = Array.isArray(rawTrends) ? rawTrends.slice(0, 5) : [];

    // Step 3: Calibrated zero-output-token scoring & categorization via Gemini Decision 1
    const velocityCriteria = [
      'Cooling off or outdated topic with fading engagement.',
      'Steady evergreen niche conversation.',
      'Rising momentum across creators this week.',
      'Breakout viral wave with immediate discovery upside.',
    ];

    const scoredTrends: TrendingTopic[] = await Promise.all(
      trendList.map(async (item, idx) => {
        const decisionRes = await decisionsAi.decisions.create({
          model: 'gemini-decision-1',
          input: [
            {
              type: 'text',
              text: JSON.stringify({
                platform,
                niche,
                trend: item,
              }),
            },
          ],
          questions: {
            trend_velocity: {
              type: 'score',
              instructions:
                'Rate the current momentum and breakout potential of this trend on the target platform.',
              criteria: velocityCriteria,
            },
            sponsor_safe: {
              type: 'noul',
              instructions:
                'Is this trend brand-safe and appropriate for mainstream creator sponsorships?',
              criteria: {
                true_description: 'Constructive, brand-friendly, non-controversial creator topic.',
                false_description: 'Sensitive drama, unsafe stunts, or risky controversy.',
              },
            },
            content_angle: {
              type: 'choice',
              instructions:
                'Which creator execution angle fits this trend best?',
              criteria: {
                tutorial_breakdown: 'How-to guide, tips, or step-by-step workflow.',
                hot_take_commentary: 'Opinionated insight or industry commentary.',
                behind_the_scenes: 'Process walkthrough, studio BTS, or vlog.',
                product_demo: 'Hands-on review, gear test, or comparison.',
              },
            },
          },
        });

        if (!decisionRes.answers) {
          throw new Error('Decisions API returned empty answers while scoring trends.');
        }

        const velAns = decisionRes.answers.trend_velocity;
        const safeAns = decisionRes.answers.sponsor_safe;
        const angleAns = decisionRes.answers.content_angle;

        const velocityScore =
          velAns?.type === 'score'
            ? Math.round((velAns.score / (velocityCriteria.length - 1)) * 100)
            : 50;

        let velocityLabel = 'Rising';
        if (velAns?.type === 'score') {
          const topIdx = Object.entries(velAns.probabilities).sort(
            ([, a], [, b]) => b - a
          )[0]?.[0];
          const rawLabel = topIdx ? velAns.legend[topIdx] : '';
          velocityLabel = rawLabel.split(' ')[0] || 'Rising';
        }

        const sponsorSafe =
          safeAns?.type === 'noul' ? safeAns.noul >= 0.6 : false;
        const safetyConfidence =
          safeAns?.type === 'noul' ? Math.round(safeAns.confidence * 100) : 50;
        const contentAngle =
          angleAns?.type === 'choice'
            ? angleAns.choice.replace(/_/g, ' ')
            : 'tutorial breakdown';

        return {
          id: `trend-${platform.toLowerCase()}-${idx + 1}`,
          platform,
          title: item.title,
          category: item.category,
          summary: item.summary,
          suggestedHook: item.suggestedHook,
          recommendedFormat: item.recommendedFormat,
          hashtags: (item.hashtags || []).map((t) =>
            t.startsWith('#') ? t : `#${t.replace(/\s+/g, '')}`
          ),
          velocityScore,
          velocityLabel,
          sponsorSafe,
          safetyConfidence,
          contentAngle,
        };
      })
    );

    // Sort highest Decision 1 velocityScore first
    scoredTrends.sort((a, b) => b.velocityScore - a.velocityScore);

    return NextResponse.json({
      trends: scoredTrends,
      sources,
      platform,
      fetchedAt: new Date().toISOString(),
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
