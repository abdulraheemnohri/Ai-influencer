import { NextRequest, NextResponse } from 'next/server';
import { Type } from '@google/genai';
import { ai, decisionsAi, formatGeminiError } from '@/lib/gemini';
import { ProviderConfigError, runWithAiProvider } from '@/lib/ai-providers';
import {
  PLATFORM_SPECS,
  type AdaptedPostVariant,
  type PlatformAuthRecord,
  type SocialPlatform,
  type WorkflowDefinition,
  type WorkflowRunResult,
  type WorkflowRunStep,
} from '@/lib/studio-types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      workflow: WorkflowDefinition;
      inputText: string;
      brandVoice?: string;
      platformAuths?: PlatformAuthRecord[];
    };

    const workflow = body.workflow;
    const inputText = (body.inputText || '').trim();
    const brandVoice =
      body.brandVoice?.trim() || 'Editorial, authentic creator voice';
    const platformAuths = Array.isArray(body.platformAuths)
      ? body.platformAuths
      : [];

    if (!workflow || !inputText) {
      return NextResponse.json(
        { error: 'Workflow definition and input payload are required.' },
        { status: 400 }
      );
    }

    const steps: WorkflowRunStep[] = [
      {
        step: `Trigger (${workflow.trigger})`,
        status: 'passed',
        detail: `Accepted ${inputText.length} characters across ${workflow.targetPlatforms.length} target platform(s).`,
      },
    ];

    // Step 2: Platform Authorization & Policy Verification
    const authorizedPlatforms: SocialPlatform[] = [];
    const blockedPlatforms: string[] = [];
    const approvalNotes: string[] = [];

    for (const p of workflow.targetPlatforms) {
      const auth = platformAuths.find((a) => a.platform === p);
      if (auth && auth.status === 'Revoked') {
        blockedPlatforms.push(`${p} (Revoked)`);
      } else if (
        auth &&
        workflow.action === 'Adapt & Queue to Scheduler' &&
        auth.allowWorkflowPublish === false
      ) {
        blockedPlatforms.push(`${p} (Publish Disabled)`);
      } else if (
        auth &&
        workflow.action === 'Draft Reply in Engagement Inbox' &&
        auth.allowEngagementReplies === false
      ) {
        blockedPlatforms.push(`${p} (Replies Disabled)`);
      } else if (
        auth &&
        auth.approvalMode === 'Read-Only Monitor' &&
        workflow.action !== 'Generate Brand Pitch Brief'
      ) {
        blockedPlatforms.push(`${p} (Read-Only Monitor)`);
      } else {
        authorizedPlatforms.push(p);
        const mode = auth?.approvalMode || 'Require Approval';
        const cap = auth?.dailyPostCap ? ` · cap ${auth.dailyPostCap}/d` : '';
        approvalNotes.push(`${p}: ${mode}${cap}`);
      }
    }

    if (authorizedPlatforms.length === 0) {
      steps.push({
        step: 'Platform Authorization Gate',
        status: 'blocked',
        detail: `Target platforms blocked by authorization policy (${blockedPlatforms.join(', ')}). Update permissions in Platform Auth.`,
      });
      const blockedResult: WorkflowRunResult = {
        workflowId: workflow.id,
        ranAt: new Date().toISOString(),
        providerUsed: `${workflow.providerId}/${workflow.modelId}`,
        decisionSummary: 'Skipped (blocked at authorization gate)',
        authSummary: blockedPlatforms.join(', '),
        steps,
        outputPreview:
          'Workflow stopped because all selected target platforms are revoked, read-only, or have publishing/reply automation disabled in Platform Auth.',
      };
      return NextResponse.json({ result: blockedResult });
    }

    steps.push({
      step: 'Platform Authorization Gate',
      status: 'passed',
      detail: `Authorized: ${authorizedPlatforms.join(', ')} (${approvalNotes.join(' · ')})${
        blockedPlatforms.length > 0 ? ` · Skipped: ${blockedPlatforms.join(', ')}` : ''
      }`,
    });

    // Step 3: Gemini Decision 1 Calibrated Quality & Safety Gate
    let decisionSummary = 'Decision Gate bypassed by workflow settings';
    if (workflow.requireDecisionGate) {
      if (!process.env.GEMINI_API_KEY) {
        return NextResponse.json(
          { error: 'GEMINI_API_KEY is required for the Gemini Decision 1 workflow gate.' },
          { status: 500 }
        );
      }

      const priorityCriteria = [
        'Low signal or vague input needing manual direction.',
        'Standard routine creator update.',
        'High-engagement content or community opportunity.',
        'Urgent breakout trend or high-value sponsor lead.',
      ];

      const decisionRes = await decisionsAi.decisions.create({
        model: 'gemini-decision-1',
        input: [
          {
            type: 'text',
            text: JSON.stringify({
              workflow_name: workflow.name,
              trigger: workflow.trigger,
              action: workflow.action,
              platforms: authorizedPlatforms,
              payload: inputText,
            }),
          },
        ],
        questions: {
          safe_to_automate: {
            type: 'noul',
            instructions:
              'Is this payload brand-safe, authentic, and free of spam or policy violations so the AI workflow can proceed?',
            criteria: {
              true_description: 'Legitimate creator brief, trend, or audience comment.',
              false_description: 'Spam, abusive trolling, scam solicitation, or empty junk.',
            },
          },
          workflow_priority: {
            type: 'score',
            instructions: 'Rate the strategic priority of executing this workflow now.',
            criteria: priorityCriteria,
          },
          recommended_route: {
            type: 'choice',
            instructions: 'Which execution path best fits this payload?',
            criteria: {
              publish_pipeline: 'Multi-platform post adaptation & scheduling.',
              engagement_reply: 'Audience or brand comment reply drafting.',
              brand_pitch: 'Sponsorship outreach or campaign proposal.',
              manual_review: 'Sensitive topic requiring human review.',
            },
          },
        },
      });

      if (!decisionRes.answers) {
        return NextResponse.json(
          { error: 'Decisions API returned no answers for workflow gate.' },
          { status: 400 }
        );
      }

      const safeAns = decisionRes.answers.safe_to_automate;
      const prioAns = decisionRes.answers.workflow_priority;
      const routeAns = decisionRes.answers.recommended_route;

      const safeProb =
        safeAns?.type === 'noul' ? Math.round(safeAns.noul * 100) : 50;
      const prioScore =
        prioAns?.type === 'score'
          ? Math.round((prioAns.score / (priorityCriteria.length - 1)) * 100)
          : 50;
      const routeChoice =
        routeAns?.type === 'choice'
          ? routeAns.choice.replace(/_/g, ' ')
          : 'publish pipeline';

      decisionSummary = `Safe ${safeProb}% · Priority ${prioScore}/100 · Route: ${routeChoice}`;

      if (safeAns?.type === 'noul' && safeAns.noul < 0.55) {
        steps.push({
          step: 'Gemini Decision 1 Safety Gate',
          status: 'gated',
          detail: `Halted automation (${decisionSummary}). Marked for manual human review.`,
        });
        const gatedResult: WorkflowRunResult = {
          workflowId: workflow.id,
          ranAt: new Date().toISOString(),
          providerUsed: `${workflow.providerId}/${workflow.modelId}`,
          decisionSummary,
          authSummary: approvalNotes.join(' · '),
          steps,
          outputPreview:
            'Workflow paused at the Gemini Decision 1 safety gate because the input was flagged as unsafe or low-confidence spam.',
        };
        return NextResponse.json({ result: gatedResult });
      }

      steps.push({
        step: 'Gemini Decision 1 Safety Gate',
        status: 'passed',
        detail: decisionSummary,
      });
    }

    // Step 4: Execute selected AI Provider
    const specNotes = authorizedPlatforms
      .map((p) => {
        const s = PLATFORM_SPECS[p];
        return `- ${p}: maxChars=${s.maxChars}, tone="${s.tone}", media="${s.mediaRatio} ${s.mediaFormat}", hashtags="${s.hashtagRule}"`;
      })
      .join('\n');

    const providerPrompt =
      workflow.action === 'Adapt & Queue to Scheduler'
        ? `Adapt this creator payload into native social posts for: ${authorizedPlatforms.join(', ')}.
Brand Voice: ${brandVoice}
Payload:
${inputText}

Platform Constraints:
${specNotes}

Write punchy, authentic copy for each platform (numbered <=280 char thread parts for X).`
        : workflow.action === 'Draft Reply in Engagement Inbox'
        ? `Draft personalized, brand-safe social media replies in the creator's voice (${brandVoice}) for ${authorizedPlatforms.join(', ')}.
Incoming Comment / Context:
${inputText}`
        : `Turn this signal into a concise sponsorship pitch & content execution brief for ${authorizedPlatforms.join(', ')} in the creator's voice (${brandVoice}).
Signal / Input:
${inputText}`;

    const aiOutput = await runWithAiProvider({
      providerId: workflow.providerId,
      modelId: workflow.modelId,
      systemInstruction: `You are executing the "${workflow.name}" creator automation workflow for ${authorizedPlatforms.join(', ')}. Be concise, authentic, and platform-native.`,
      prompt: providerPrompt,
    });

    steps.push({
      step: `AI Provider (${aiOutput.providerId} · ${aiOutput.modelId})`,
      status: 'passed',
      detail: `Generated ${aiOutput.text.length} characters of workflow output.`,
    });

    // Optional Step 5: When queuing to scheduler, extract structured AdaptedPostVariant[] via free-tier Gemini 4 Hydrogen
    let generatedVariants: AdaptedPostVariant[] | undefined;
    if (
      workflow.action === 'Adapt & Queue to Scheduler' &&
      process.env.GEMINI_API_KEY
    ) {
      const structRes = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Extract structured platform post variants from this AI workflow draft for [${authorizedPlatforms.join(', ')}]:\n\n${aiOutput.text}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                platform: { type: Type.STRING },
                headline: { type: Type.STRING },
                content: { type: Type.STRING },
                threadParts: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                hashtags: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
                mediaSpec: { type: Type.STRING },
                toneSummary: { type: Type.STRING },
                bestTime: { type: Type.STRING },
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
      const parsed = JSON.parse((structRes.text ?? '[]').trim());
      if (Array.isArray(parsed)) {
        generatedVariants = parsed as AdaptedPostVariant[];
      }
    }

    steps.push({
      step: `Action (${workflow.action})`,
      status: 'passed',
      detail: generatedVariants
        ? `Prepared ${generatedVariants.length} platform variants ready for Multi-Scheduler.`
        : 'Workflow output delivered cleanly.',
    });

    const result: WorkflowRunResult = {
      workflowId: workflow.id,
      ranAt: new Date().toISOString(),
      providerUsed: `${aiOutput.providerId} / ${aiOutput.modelId}`,
      decisionSummary,
      authSummary: approvalNotes.join(' · '),
      steps,
      outputPreview: aiOutput.text,
      generatedVariants,
    };

    return NextResponse.json({ result });
  } catch (err) {
    if (err instanceof ProviderConfigError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const formatted = formatGeminiError(err);
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
