import { ThinkingLevel } from '@google/genai';
import { ai } from '@/lib/gemini';
import type { AiProviderId, AiProviderInfo } from '@/lib/studio-types';

interface ProviderSpec extends Omit<AiProviderInfo, 'configured'> {
  endpoint?: string;
}

const PROVIDER_SPECS: ProviderSpec[] = [
  {
    id: 'gemini-free',
    name: 'Google Gemini (Free Tier)',
    tier: 'Free Tier',
    envVar: 'GEMINI_API_KEY',
    defaultModel: 'gemini-4-hydrogen',
    models: [
      {
        id: 'gemini-4-hydrogen',
        label: 'Gemini 4 Hydrogen',
        note: 'Default free-tier creator strategist & multimodal router',
      },
      {
        id: 'gemini-3.1-flash-lite',
        label: 'Gemini 3.1 Flash-Lite',
        note: 'Ultra-low-latency hooks, replies & batch triage',
      },
    ],
    description:
      'Primary zero-cost Google AI engine supporting Search/Maps/URL grounding, Decisions API calibration, and Live Voice.',
  },
  {
    id: 'gemini-pro',
    name: 'Google Gemini Pro',
    tier: 'Paid Key',
    envVar: 'GEMINI_API_KEY',
    defaultModel: 'gemini-4-neon',
    models: [
      {
        id: 'gemini-4-neon',
        label: 'Gemini 4 Neon',
        note: 'High-craft creative writing & multimodal video audit',
      },
      {
        id: 'gemini-4-carbon',
        label: 'Gemini 4 Carbon (High Thinking)',
        note: 'Deep multi-step campaign & pricing architecture',
      },
    ],
    description:
      'Advanced Google reasoning models for complex brand strategy when a billing-enabled Gemini key is active.',
  },
  {
    id: 'groq',
    name: 'Groq Cloud Inference',
    tier: 'Free Tier',
    envVar: 'GROQ_API_KEY',
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    defaultModel: 'llama-3.3-70b-versatile',
    models: [
      {
        id: 'llama-3.3-70b-versatile',
        label: 'Llama 3.3 70B Versatile',
        note: 'Fast open-weights social drafting',
      },
      {
        id: 'llama-3.1-8b-instant',
        label: 'Llama 3.1 8B Instant',
        note: 'High-speed comment & tag generation',
      },
    ],
    description:
      'High-speed open-weights inference provider (free developer tier available via GROQ_API_KEY in Settings > Secrets).',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter Multi-Model',
    tier: 'Free Tier',
    envVar: 'OPENROUTER_API_KEY',
    endpoint: 'https://openrouter.ai/api/v1/chat/completions',
    defaultModel: 'meta-llama/llama-3.3-70b-instruct:free',
    models: [
      {
        id: 'meta-llama/llama-3.3-70b-instruct:free',
        label: 'Llama 3.3 70B (:free)',
        note: 'Zero-cost OpenRouter community route',
      },
      {
        id: 'google/gemma-3-27b-it:free',
        label: 'Gemma 3 27B (:free)',
        note: 'Zero-cost Google open model route',
      },
      {
        id: 'deepseek/deepseek-chat',
        label: 'DeepSeek Chat',
        note: 'Structured thread & script drafting',
      },
    ],
    description:
      'Unified gateway to free and community models via OPENROUTER_API_KEY in Settings > Secrets.',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    tier: 'BYO Server Secret',
    envVar: 'OPENAI_API_KEY',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    defaultModel: 'gpt-4o-mini',
    models: [
      {
        id: 'gpt-4o-mini',
        label: 'GPT-4o mini',
        note: 'Fast copywriting & caption adaptation',
      },
      {
        id: 'gpt-4.1',
        label: 'GPT-4.1',
        note: 'Flagship instruction-following strategist',
      },
      {
        id: 'o3-mini',
        label: 'o3-mini',
        note: 'Analytical campaign planning',
      },
    ],
    description:
      'Optional OpenAI provider routed strictly on the server when OPENAI_API_KEY is configured in Settings > Secrets.',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    tier: 'BYO Server Secret',
    envVar: 'ANTHROPIC_API_KEY',
    endpoint: 'https://api.anthropic.com/v1/messages',
    defaultModel: 'claude-3-5-haiku-latest',
    models: [
      {
        id: 'claude-3-5-haiku-latest',
        label: 'Claude 3.5 Haiku',
        note: 'Crisp conversational voice replies',
      },
      {
        id: 'claude-3-7-sonnet-latest',
        label: 'Claude 3.7 Sonnet',
        note: 'Long-form storytelling & editorial scripts',
      },
    ],
    description:
      'Optional Anthropic provider routed strictly on the server when ANTHROPIC_API_KEY is configured in Settings > Secrets.',
  },
  {
    id: 'mistral',
    name: 'Mistral AI',
    tier: 'BYO Server Secret',
    envVar: 'MISTRAL_API_KEY',
    endpoint: 'https://api.mistral.ai/v1/chat/completions',
    defaultModel: 'mistral-small-latest',
    models: [
      {
        id: 'mistral-small-latest',
        label: 'Mistral Small',
        note: 'Fast multilingual caption generation',
      },
      {
        id: 'mistral-large-latest',
        label: 'Mistral Large',
        note: 'Complex European & global campaign briefs',
      },
    ],
    description:
      'Optional Mistral provider routed strictly on the server when MISTRAL_API_KEY is configured in Settings > Secrets.',
  },
];

export function getAiProvidersCatalog(): AiProviderInfo[] {
  return PROVIDER_SPECS.map((spec) => ({
    id: spec.id,
    name: spec.name,
    tier: spec.tier,
    envVar: spec.envVar,
    configured: Boolean(process.env[spec.envVar]?.trim()),
    defaultModel: spec.defaultModel,
    models: spec.models,
    description: spec.description,
  }));
}

export class ProviderConfigError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.status = status;
  }
}

export async function runWithAiProvider(params: {
  providerId: AiProviderId;
  modelId?: string;
  systemInstruction: string;
  prompt: string;
}): Promise<{ text: string; providerId: AiProviderId; modelId: string }> {
  const spec = PROVIDER_SPECS.find((p) => p.id === params.providerId);
  if (!spec) {
    throw new ProviderConfigError(`Unsupported AI provider: ${params.providerId}`, 400);
  }

  const secret = process.env[spec.envVar]?.trim();
  if (!secret) {
    throw new ProviderConfigError(
      `${spec.name} requires ${spec.envVar} in Settings > Secrets on the server.`,
      400
    );
  }

  const allowedModels = new Set(spec.models.map((m) => m.id));
  const modelId =
    params.modelId && allowedModels.has(params.modelId)
      ? params.modelId
      : spec.defaultModel;

  if (spec.id === 'gemini-free' || spec.id === 'gemini-pro') {
    const config: Record<string, unknown> = {
      systemInstruction: params.systemInstruction,
    };
    if (modelId === 'gemini-4-carbon') {
      config.thinkingConfig = { thinkingLevel: ThinkingLevel.HIGH };
    }
    const response = await ai.models.generateContent({
      model: modelId,
      contents: params.prompt,
      config,
    });
    return {
      text: (response.text ?? '').trim(),
      providerId: spec.id,
      modelId,
    };
  }

  if (spec.id === 'anthropic') {
    const res = await fetch(spec.endpoint!, {
      method: 'POST',
      headers: {
        'x-api-key': secret,
        'anthropic-version': '2023-06-01',
        'content-type': 'application/json',
      },
      body: JSON.stringify({
        model: modelId,
        max_tokens: 1200,
        system: params.systemInstruction,
        messages: [{ role: 'user', content: params.prompt }],
      }),
    });
    const data = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
      error?: { message?: string };
    };
    if (!res.ok) {
      throw new ProviderConfigError(
        data.error?.message || `Anthropic API returned ${res.status}`,
        res.status
      );
    }
    const text = (data.content ?? [])
      .filter((c) => c.type === 'text' && c.text)
      .map((c) => c.text)
      .join('\n')
      .trim();
    return { text, providerId: spec.id, modelId };
  }

  // OpenAI-compatible providers: OpenAI, Groq, OpenRouter, Mistral
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secret}`,
    'Content-Type': 'application/json',
  };
  if (spec.id === 'openrouter' && process.env.APP_URL) {
    headers['HTTP-Referer'] = process.env.APP_URL;
    headers['X-Title'] = 'PulseCraft Studio';
  }

  const res = await fetch(spec.endpoint!, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: modelId,
      messages: [
        { role: 'system', content: params.systemInstruction },
        { role: 'user', content: params.prompt },
      ],
    }),
  });
  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    error?: { message?: string };
  };
  if (!res.ok) {
    throw new ProviderConfigError(
      data.error?.message || `${spec.name} API returned ${res.status}`,
      res.status
    );
  }
  const text = data.choices?.[0]?.message?.content?.trim() || '';
  return { text, providerId: spec.id, modelId };
}
