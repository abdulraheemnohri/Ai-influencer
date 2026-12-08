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
      topic: string;
      platform?: string;
      previousInteractionId?: string;
    };

    const topic = (body.topic || '').trim();
    if (!topic) {
      return NextResponse.json({ error: 'Research topic is required.' }, { status: 400 });
    }

    const platform = body.platform || 'All Platforms';
    const prompt = body.previousInteractionId
      ? topic
      : `Conduct comprehensive social media & creator economy research for an influencer targeting ${platform}.
Research Topic: ${topic}

Format the report clearly in Markdown with:
1. Executive Trend Summary
2. Viral Format & Hook Mechanics (with cited creator/industry examples)
3. Brand Sponsorship & Monetization Landscape (data table where possible)
4. 14-Day Actionable Content & Outreach Blueprint`;

    const interaction = await ai.interactions.create({
      agent: 'deep-research-preview-04-2026',
      input: prompt,
      background: true,
      ...(body.previousInteractionId
        ? { previous_interaction_id: body.previousInteractionId }
        : {}),
      agent_config: {
        type: 'deep-research',
        thinking_summaries: 'auto',
        visualization: 'auto',
      },
    });

    return NextResponse.json({
      interactionId: interaction.id,
      status: interaction.status,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const interactionId = searchParams.get('id');
    if (!interactionId) {
      return NextResponse.json({ error: 'Missing interaction id.' }, { status: 400 });
    }

    const interaction = await ai.interactions.get(interactionId);

    const progressSteps: Array<{
      type: string;
      label: string;
      detail?: string;
    }> = [];
    let fullReport = '';
    const images: string[] = [];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    for (const step of (interaction.steps ?? []) as any[]) {
      if (step.type === 'thought') {
        const summaryText = Array.isArray(step.summary)
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          ? step.summary.map((c: any) => c.text || '').join('')
          : '';
        if (summaryText) {
          progressSteps.push({
            type: 'thought',
            label: 'Reasoning',
            detail: summaryText,
          });
        }
      } else if (step.type === 'google_search_call') {
        progressSteps.push({
          type: 'search',
          label: 'Web Search',
          detail: step.arguments?.queries?.join(', ') || JSON.stringify(step.arguments || {}),
        });
      } else if (step.type === 'url_context_call') {
        progressSteps.push({
          type: 'url',
          label: 'Reading Sources',
          detail: step.arguments?.urls?.join(', ') || JSON.stringify(step.arguments || {}),
        });
      } else if (step.type === 'code_execution_call') {
        progressSteps.push({
          type: 'code',
          label: 'Data Analysis',
          detail: 'Running quantitative visualization / analysis',
        });
      } else if (step.type === 'model_output') {
        for (const item of step.content ?? []) {
          if (item.type === 'text' && item.text) {
            fullReport += item.text;
          } else if (item.type === 'image' && item.data) {
            images.push(`data:${item.mime_type || 'image/png'};base64,${item.data}`);
          }
        }
      }
    }

    return NextResponse.json({
      interactionId: interaction.id,
      status: interaction.status,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      error: (interaction as any).error || null,
      progressSteps,
      report: fullReport,
      images,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
