import { NextResponse } from 'next/server';
import { getAiProvidersCatalog } from '@/lib/ai-providers';
import { getPublishLogs, getServerQueue, listSanitizedOAuthSessions } from '@/lib/server-store';

export const BACKEND_API_CATALOG = [
  {
    method: 'GET/PUT',
    path: '/api/server/control',
    category: 'Server Control',
    description: 'Token-authorized runtime diagnostics and persisted scheduler/browser policy settings',
  },
  {
    method: 'GET',
    path: '/api/health',
    category: 'System',
    description: 'Server runtime, AI readiness, queue count, and API endpoint manifest',
  },
  {
    method: 'POST',
    path: '/api/ai/repurpose',
    category: 'Content Adapter',
    description: 'Core message -> X tweets+hashtags, Instagram visual copy, LinkedIn thought-leadership',
  },
  {
    method: 'POST',
    path: '/api/ai/adapt-schedule',
    category: 'Content Adapter',
    description: 'Adapts campaign briefs into all 10 platform variants & media specs',
  },
  {
    method: 'POST',
    path: '/api/ai/suggest-hashtags',
    category: 'Scheduler AI',
    description: 'Generates categorized hashtags & Gemini Decision 1 readiness check',
  },
  {
    method: 'GET/POST',
    path: '/api/scheduler/optimize',
    category: 'Scheduler Engine',
    description: 'Computes peak-traffic optimal times and runs 4-stage queue readiness audit',
  },
  {
    method: 'GET/POST/PATCH/DELETE',
    path: '/api/scheduler/queue',
    category: 'Queue System',
    description: 'Manages server-backed multi-platform publishing queue items',
  },
  {
    method: 'POST',
    path: '/api/scheduler/publish',
    category: 'Queue System',
    description: 'Executes live OAuth dispatch or manual publish confirmation with policy & rate-cap gates',
  },
  {
    method: 'POST',
    path: '/api/scheduler/notifications',
    category: 'Creator Publishing',
    description: 'Promotes due Ready posts using the shared workspace-timezone and daily-cap policy',
  },
  {
    method: 'GET',
    path: '/api/scheduler/manual-drafts',
    category: 'Creator Publishing',
    description: 'Lists drafts awaiting creator action, plus confirmed and skipped history',
  },
  {
    method: 'POST',
    path: '/api/scheduler/manual-drafts/:id/:action',
    category: 'Creator Publishing',
    description: 'Records opened, creator-confirmed Published, or Skipped with per-post lock and atomic audit',
  },
  {
    method: 'GET/PUT/DELETE',
    path: '/api/settings',
    category: 'Project Control',
    description: 'Reads, updates, or resets workspace config, cadence, timezone, and automation guardrails',
  },
  {
    method: 'GET/POST/DELETE',
    path: '/api/local-ai',
    category: 'Local AI',
    description: 'Loopback-only Ollama model discovery, download, deletion, and local chat inference',
  },
  {
    method: 'GET',
    path: '/api/auth/platforms',
    category: 'Authorization',
    description: 'Reports 10-platform OAuth readiness, env names, callback URIs, and sessions',
  },
  {
    method: 'GET',
    path: '/api/auth/platforms/url',
    category: 'Authorization',
    description: 'Generates OAuth 2.0 consent URL + PKCE/state cookie for each platform',
  },
  {
    method: 'GET',
    path: '/api/auth/platforms/callback',
    category: 'Authorization',
    description: 'Verifies OAuth state, exchanges auth codes server-side, stores session',
  },
  {
    method: 'POST/DELETE',
    path: '/api/auth/platforms/verify',
    category: 'Authorization',
    description: 'Validates scopes, secrets & auth policies or clears server OAuth session',
  },
  {
    method: 'POST',
    path: '/api/workflows/execute',
    category: 'Automation',
    description: 'Runs multi-step trigger -> Auth Gate -> Decision 1 -> AI Provider workflow',
  },
  {
    method: 'POST',
    path: '/api/ai/engagement',
    category: 'Engagement',
    description: 'Monitors Comments & DMs, detects tone/intent/safety, drafts voice replies',
  },
  {
    method: 'GET/POST',
    path: '/api/ai/trends',
    category: 'Research',
    description: 'Live platform trend tracking & brand-safety scoring via Google Search',
  },
  {
    method: 'GET/POST',
    path: '/api/ai/providers',
    category: 'AI Providers',
    description: 'Catalog & multi-provider testing (Gemini, Groq, OpenRouter, OpenAI, Anthropic, Mistral, Ollama local)',
  },
  {
    method: 'GET',
    path: '/api/auth/platforms',
    category: 'Authorization',
    description: 'Returns OAuth readiness, connection state, and the implemented publication capability per platform',
  },
  {
    method: 'POST',
    path: '/api/live/ticket',
    category: 'Realtime Voice',
    description: 'Issues a short-lived single-use ticket after same-origin admin-token authorization',
  },
  {
    method: 'WS',
    path: '/ws/live',
    category: 'Realtime Voice',
    description: 'Gemini Live voice/transcription proxy with strict Origin validation, 1 MiB payload ceiling, and concurrent session cap',
  },
];

export async function GET() {
  const providers = await getAiProvidersCatalog();
  const configuredProviders = providers.filter((p) => p.configured).length;
  const oauthSessions = listSanitizedOAuthSessions();

  return NextResponse.json({
    ok: true,
    runtime: 'nodejs',
    serverTime: new Date().toISOString(),
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    configuredProviders,
    totalProviders: providers.length,
    queueLength: getServerQueue().length,
    publishLogCount: getPublishLogs().length,
    connectedOAuthCount: Object.keys(oauthSessions).length,
    endpoints: BACKEND_API_CATALOG,
  });
}
