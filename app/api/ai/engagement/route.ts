import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import { ai, formatGeminiError } from '@/lib/gemini';

interface IncomingMessageInput {
  id: string;
  platform: string;
  messageType?: 'Comment' | 'Direct Message';
  authorHandle: string;
  postTitle: string;
  commentText: string;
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
      comments: IncomingMessageInput[];
      brandVoice?: string;
      replyPolicy?: string;
      model?: 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite';
    };

    const messages = Array.isArray(body.comments) ? body.comments : [];
    if (messages.length === 0) {
      return NextResponse.json(
        { error: 'At least one incoming comment or direct message is required.' },
        { status: 400 }
      );
    }

    const model =
      body.model === 'gemini-3.1-flash-lite'
        ? 'gemini-3.1-flash-lite'
        : 'gemini-4-hydrogen';

    const brandVoice =
      body.brandVoice?.trim() ||
      'Warm, editorial, authentic creator voice; concise, helpful, and brand-aligned';
    const replyPolicy =
      body.replyPolicy?.trim() ||
      'Thank supporters warmly; answer product/gear support questions clearly; route sponsorship DMs & comments toward media kit/email next steps; de-escalate constructive feedback gracefully; leave suggestedReply empty for spam/scams/trolls and mark brandSafety as Escalate.';

    const prompt = `Analyze each incoming social media Comment or Direct Message. Identify the exact tone, sentiment, intent, urgency, and brand safety status, then generate a helpful, brand-aligned response tailored to the channel type (public Comment vs private Direct Message).

Influencer Voice: ${brandVoice}
Reply & Moderation Policy: ${replyPolicy}

Incoming Messages:
${JSON.stringify(messages, null, 2)}

Rules:
- For Direct Messages: write a helpful, 1-on-1 conversational reply (e.g., clear next step for sponsorship inquiries or direct troubleshooting for support questions).
- For Comments: match the public brevity and energy of each platform (punchy on X/TikTok, warm on Instagram/YouTube, executive on LinkedIn).
- Never fabricate URLs, coupon codes, or unverified claims.
- For spam, phishing, bots, or abusive harassment (TrollOrSpam), set brandSafety to "Escalate" and set suggestedReply to "" (empty string).`;

    const response = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        systemInstruction:
          'You are an AI influencer community & DM manager that classifies tone, sentiment, intent, and urgency, and drafts helpful, brand-aligned responses.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              id: { type: Type.STRING },
              detectedTone: {
                type: Type.STRING,
                description:
                  'Concise 2-3 word tone label such as "Enthusiastic & Curious", "Professional & Direct", "Frustrated & Urgent", "Friendly & Casual", or "Hostile / Spam".',
              },
              sentiment: {
                type: Type.STRING,
                description:
                  'One of: Positive, Neutral, Constructive, Negative',
              },
              sentimentScore: {
                type: Type.INTEGER,
                description: 'Integer from -100 (very negative) to 100 (very positive)',
              },
              intent: {
                type: Type.STRING,
                description:
                  'One of: Praise, Question, BrandCollab, SupportRequest, Feedback, TrollOrSpam',
              },
              urgency: {
                type: Type.STRING,
                description: 'One of: High, Normal, Low',
              },
              brandSafety: {
                type: Type.STRING,
                description: 'One of: Safe, Caution, Escalate',
              },
              analysisSummary: {
                type: Type.STRING,
                description:
                  'Brief 1-sentence rationale summarizing tone, intent, and recommended handling.',
              },
              suggestedReply: {
                type: Type.STRING,
                description:
                  'Helpful, brand-aligned reply tailored to whether the input is a Comment or Direct Message (empty string for spam/troll escalation).',
              },
            },
            required: [
              'id',
              'detectedTone',
              'sentiment',
              'sentimentScore',
              'intent',
              'urgency',
              'brandSafety',
              'analysisSummary',
              'suggestedReply',
            ],
          },
        },
      },
    });

    const parsed = JSON.parse((response.text ?? '[]').trim());
    return NextResponse.json({
      results: Array.isArray(parsed) ? parsed : [],
      model,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
