'use client';

import React, { useState, useEffect } from 'react';
import Markdown from 'react-markdown';
import {
  Cpu,
  CheckCircle2,
  AlertCircle,
  Play,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import type { AiProviderId, AiProviderInfo } from '@/lib/studio-types';

interface AiProvidersPanelProps {
  defaultProviderId: AiProviderId;
  defaultModelId: string;
  onSelectDefaultProvider: (providerId: AiProviderId, modelId: string) => void;
}

export default function AiProvidersPanel({
  defaultProviderId,
  defaultModelId,
  onSelectDefaultProvider,
}: AiProvidersPanelProps) {
  const [providers, setProviders] = useState<AiProviderInfo[]>([]);
  const [loadingList, setLoadingList] = useState(false);

  // Live Prompt Sandbox
  const [testProvider, setTestProvider] = useState<AiProviderId>(defaultProviderId);
  const [testModel, setTestModel] = useState<string>(defaultModelId);
  const [testPrompt, setTestPrompt] = useState(
    'Write 3 scroll-stopping opening hooks for a 45-second creator studio lighting video.'
  );
  const [runningTest, setRunningTest] = useState(false);
  const [testResult, setTestResult] = useState<{
    text: string;
    providerId: string;
    modelId: string;
    latencyMs: number;
  } | null>(null);
  const [testError, setTestError] = useState<string | null>(null);

  const loadProviders = async () => {
    setLoadingList(true);
    try {
      const res = await fetch('/api/ai/providers');
      if (!res.ok) return;
      const data = (await res.json()) as { providers?: AiProviderInfo[] };
      if (Array.isArray(data.providers)) {
        setProviders(data.providers);
      }
    } finally {
      setLoadingList(false);
    }
  };

  useEffect(() => {
    Promise.resolve().then(() => {
      loadProviders();
    });
  }, []);

  const activeProviderMeta = providers.find((p) => p.id === testProvider);

  const handleRunTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testPrompt.trim() || runningTest) return;
    setTestError(null);
    setRunningTest(true);
    try {
      const res = await fetch('/api/ai/providers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId: testProvider,
          modelId: testModel,
          prompt: testPrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Provider request failed.');
      }
      setTestResult(data);
    } catch (err) {
      setTestError(
        err instanceof Error ? err.message : 'Failed to execute provider.'
      );
    } finally {
      setRunningTest(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Multi-AI Provider Router
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Route Workflows and Studio prompts across Google Gemini (Free Tier default), Groq, OpenRouter, OpenAI, Anthropic, and Mistral. Provider secrets remain isolated on the server via Settings &gt; Secrets.
            </p>
          </div>

          <button
            type="button"
            onClick={loadProviders}
            disabled={loadingList}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${loadingList ? 'animate-spin' : ''}`}
            />
            <span>Refresh Server Status</span>
          </button>
        </div>

        <div className="text-xs text-slate-600 dark:text-slate-400">
          <span className="font-medium text-slate-800 dark:text-slate-200">Active Workflow Default:</span>{' '}
          <span className="font-mono text-indigo-700 dark:text-indigo-300">
            {defaultProviderId} / {defaultModelId}
          </span>
        </div>
      </section>

      {/* Provider Catalog Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
        {providers.map((provider) => {
          const isDefault = defaultProviderId === provider.id;

          return (
            <article
              key={provider.id}
              className={`rounded-xl border bg-white dark:bg-[#0D1424] p-5 space-y-4 flex flex-col justify-between ${
                isDefault ? 'border-indigo-600' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      {provider.name}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {provider.tier} · Env:{' '}
                      <span className="font-mono">{provider.envVar}</span>
                    </p>
                  </div>

                  {provider.configured ? (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 dark:text-emerald-400 shrink-0">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Ready</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
                      <AlertCircle className="h-3.5 w-3.5" />
                      <span>Not Set</span>
                    </span>
                  )}
                </div>

                <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400">
                  {provider.description}
                </p>

                <div className="space-y-1.5 pt-1 border-t border-slate-100 dark:border-slate-800/70">
                  {provider.models.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 text-xs"
                    >
                      <span className="font-mono text-slate-800 dark:text-slate-200 truncate">
                        {m.id}
                      </span>
                      <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {m.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800/70">
                <button
                  type="button"
                  onClick={() => {
                    setTestProvider(provider.id);
                    setTestModel(provider.defaultModel);
                  }}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
                >
                  Load in Tester
                </button>

                <button
                  type="button"
                  onClick={() =>
                    onSelectDefaultProvider(provider.id, provider.defaultModel)
                  }
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    isDefault
                      ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/35'
                      : 'bg-indigo-600 text-white hover:bg-indigo-700'
                  }`}
                >
                  {isDefault ? 'Active Default' : 'Set Default'}
                </button>
              </div>
            </article>
          );
        })}
      </div>

      {/* Live Provider Prompt Sandbox */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Test AI Provider Route
          </h2>
        </div>

        <form onSubmit={handleRunTest} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select
              aria-label="Select AI Provider"
              value={testProvider}
              onChange={(e) => {
                const nextId = e.target.value as AiProviderId;
                setTestProvider(nextId);
                const found = providers.find((p) => p.id === nextId);
                if (found) setTestModel(found.defaultModel);
              }}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              {providers.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.configured ? 'Ready' : `Needs ${p.envVar}`})
                </option>
              ))}
            </select>

            <select
              aria-label="Select Provider Model"
              value={testModel}
              onChange={(e) => setTestModel(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-200"
            >
              {(activeProviderMeta?.models || []).map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label} ({m.id})
                </option>
              ))}
            </select>
          </div>

          <textarea
            rows={3}
            value={testPrompt}
            onChange={(e) => setTestPrompt(e.target.value)}
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
          />

          <button
            type="submit"
            disabled={runningTest || !testPrompt.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
          >
            {runningTest ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
            <span>{runningTest ? 'Running Provider...' : 'Run Test Prompt'}</span>
          </button>
        </form>

        {testError && (
          <div className="rounded-lg border border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
            {testError}
          </div>
        )}

        {testResult && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-4 space-y-2">
            <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {testResult.providerId} · {testResult.modelId} · {testResult.latencyMs}ms
            </div>
            <div className="prose prose-sm prose-slate dark:prose-invert max-w-none">
              <Markdown>{testResult.text}</Markdown>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
