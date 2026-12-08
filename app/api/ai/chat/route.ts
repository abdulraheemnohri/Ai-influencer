import { NextRequest, NextResponse } from 'next/server';
import { ThinkingLevel } from '@google/genai';
import { ai, formatGeminiError } from '@/lib/gemini';

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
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
      messages: ChatMessageInput[];
      platform?: string;
      model?: string;
      useSearch?: boolean;
      useMaps?: boolean;
      useUrlContext?: boolean;
      latLng?: { latitude: number; longitude: number } | null;
      brandVoice?: string;
    };

    const messages = Array.isArray(body.messages) ? body.messages : [];
    if (messages.length === 0) {
      return NextResponse.json({ error: 'Messages are required.' }, { status: 400 });
    }

    const platform = body.platform || 'Instagram';
    const brandVoice = body.brandVoice || 'Sharp, editorial, authentic creator tone';
    const allowedModels = new Set([
      'gemini-4-hydrogen',
      'gemini-4-carbon',
      'gemini-4-neon',
      'gemini-3.1-flash-lite',
    ]);
    let selectedModel =
      body.model && allowedModels.has(body.model) ? body.model : 'gemini-4-hydrogen';

    // Grounding tools (googleSearch / googleMaps / urlContext) use free-tier gemini-4-hydrogen
    const useMaps = Boolean(body.useMaps);
    const useSearch = Boolean(body.useSearch) && !useMaps; // googleMaps cannot combine with other built-in tools
    const useUrlContext = Boolean(body.useUrlContext) && !useMaps;
    if (useSearch || useMaps || useUrlContext) {
      selectedModel = 'gemini-4-hydrogen';
    }

    const systemInstruction = `You are PulseCraft, a senior AI Influencer Strategist & Social Media Growth Director.
Target Platform: ${platform}.
Creator Brand Voice: ${brandVoice}.
Deliver actionable, platform-native content strategies: scroll-stopping 3-second hooks, retention beats, shot lists, captions, hashtag clusters, sponsor pitch angles, and posting cadence. Format cleanly in Markdown.`;

    const contents = messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    }));

    const config: Record<string, unknown> = {
      systemInstruction,
    };

    if (selectedModel === 'gemini-4-carbon') {
      config.thinkingConfig = {
        thinkingLevel: ThinkingLevel.HIGH,
      };
    }

    if (useMaps) {
      config.tools = [{ googleMaps: {} }];
      if (
        body.latLng &&
        typeof body.latLng.latitude === 'number' &&
        typeof body.latLng.longitude === 'number'
      ) {
        config.toolConfig = {
          retrievalConfig: {
            latLng: {
              latitude: body.latLng.latitude,
              longitude: body.latLng.longitude,
            },
          },
        };
      }
    } else if (useSearch || useUrlContext) {
      const tools: Array<Record<string, unknown>> = [];
      if (useSearch) tools.push({ googleSearch: {} });
      if (useUrlContext) tools.push({ urlContext: {} });
      config.tools = tools;
    }

    const response = await ai.models.generateContent({
      model: selectedModel,
      contents,
      config,
    });

    const groundingChunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];

    const groundingWeb: Array<{ uri: string; title: string }> = [];
    const groundingMaps: Array<{
      uri: string;
      title: string;
      snippets?: string[];
    }> = [];

    for (const chunk of groundingChunks) {
      if (chunk.web?.uri) {
        groundingWeb.push({
          uri: chunk.web.uri,
          title: chunk.web.title || chunk.web.uri,
        });
      }
      if (chunk.maps?.uri) {
        const snippets = (chunk.maps.placeAnswerSources?.reviewSnippets ?? [])
          .map((s) => s?.review || s?.title || '')
          .filter(Boolean);
        groundingMaps.push({
          uri: chunk.maps.uri,
          title: chunk.maps.title || 'Google Maps Place',
          snippets,
        });
      }
    }

    return NextResponse.json({
      text: response.text ?? '',
      model: selectedModel,
      groundingWeb,
      groundingMaps,
    });
  } catch (err) {
    const formatted = formatGeminiError(err);
    return NextResponse.json({ error: formatted.message }, { status: formatted.status });
  }
}
