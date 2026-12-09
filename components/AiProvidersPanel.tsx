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
  Download,
  Trash2,
  ShieldCheck,
} from 'lucide-react';
import type { AiProviderId, AiProviderInfo } from '@/lib/studio-types';

interface AiProvidersPanelProps {
  adminToken: string;
  defaultProviderId: AiProviderId;
  defaultModelId: string;
  onSelectDefaultProvider: (providerId: AiProviderId, modelId: string) => void;
}

export default function AiProvidersPanel({
  adminToken,
  defaultProviderId,
  defaultModelId,
  onSelectDefaultProvider,
}: AiProvidersPanelProps) {
  const [providers, setProviders] = useState<AiProviderInfo[]>([]);
  const [loadingList, setLoadingList] = useState(false);
  const [localConnected, setLocalConnected] = useState(false);
  const [localModels, setLocalModels] = useState<Array<{ name: string; size: number; family: string | null; parameterSize: string | null; quantization: string | null }>>([]);
  const [localError, setLocalError] = useState('');
  const [localBusy, setLocalBusy] = useState(false);
  const [pullModelName, setPullModelName] = useState('');
  const [localSelectedModel, setLocalSelectedModel] = useState('');
  const [localPrompt, setLocalPrompt] = useState('Write three concise social-media hooks for a creator video about practical home studio lighting.');
  const [localOutput, setLocalOutput] = useState('');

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

  const refreshLocalModels = async () => {
    if (!adminToken) {
      setLocalConnected(false);
      setLocalError('Unlock the local workspace first to manage local models.');
      return;
    }
    setLocalBusy(true);
    setLocalError('');
    try {
      const response = await fetch('/api/local-ai', {
        headers: { Authorization: `Bearer ${adminToken}` },
        cache: 'no-store',
      });
      const data = await response.json();
      setLocalConnected(Boolean(data.connected));
      setLocalModels(Array.isArray(data.models) ? data.models : []);
      if (!response.ok || !data.connected) throw new Error(data.error || 'Ollama is not available.');
      if (!localSelectedModel && data.models?.[0]?.name) setLocalSelectedModel(data.models[0].name);
      if (localSelectedModel && !data.models?.some((model: { name: string }) => model.name === localSelectedModel)) {
        setLocalSelectedModel(data.models?.[0]?.name || '');
      }
    } catch (error) {
      setLocalConnected(false);
      setLocalError(error instanceof Error ? error.message : 'Unable to reach local Ollama.');
    } finally {
      setLocalBusy(false);
    }
  };

  useEffect(() => {
    if (adminToken) void refreshLocalModels();
  }, [adminToken]);

  const runLocalAction = async (payload: Record<string, string>) => {
    if (!adminToken) throw new Error('Unlock the local workspace first.');
    const response = await fetch('/api/local-ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
      body: JSON.stringify(payload),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Local AI operation failed.');
    return data;
  };

  const pullLocalModel = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!pullModelName.trim() || localBusy) return;
    setLocalBusy(true);
    setLocalError('');
    try {
      await runLocalAction({ action: 'pull', model: pullModelName.trim() });
      setLocalSelectedModel(pullModelName.trim());
      setPullModelName('');
      await refreshLocalModels();
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Model download failed.');
    } finally {
      setLocalBusy(false);
    }
  };

  const deleteLocalModel = async (model: string) => {
    if (localBusy || !window.confirm(`Delete local model ${model}? This removes its downloaded files from Ollama.`)) return;
    setLocalBusy(true);
    setLocalError('');
    try {
      const response = await fetch('/api/local-ai', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
        body: JSON.stringify({ model }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Model deletion failed.');
      if (localSelectedModel === model) setLocalSelectedModel('');
      await refreshLocalModels();
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Model deletion failed.');
    } finally {
      setLocalBusy(false);
    }
  };

  const runLocalTest = async () => {
    if (!localSelectedModel || !localPrompt.trim() || localBusy) return;
    setLocalBusy(true);
    setLocalError('');
    setLocalOutput('');
    try {
      const result = await runLocalAction({ action: 'generate', model: localSelectedModel, prompt: localPrompt });
      setLocalOutput(result.text || '(The local model returned an empty response.)');
    } catch (error) {
      setLocalError(error instanceof Error ? error.message : 'Local model test failed.');
    } finally {
      setLocalBusy(false);
    }
  };

  const handleRunTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testPrompt.trim() || runningTest) return;
    setTestError(null);
    setRunningTest(true);
    try {
      if (!adminToken) throw new Error('Unlock the local workspace before testing AI providers.');
      const res = await fetch('/api/ai/providers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${adminToken}` },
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

      {/* Local model runtime and model manager */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">Local AI · Ollama</h2>
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${localConnected ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>{localConnected ? 'Connected' : 'Not connected'}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Local inference at 127.0.0.1:11434. Prompts stay on this computer; this panel never falls back to a cloud provider.</p>
          </div>
          <button type="button" onClick={() => void refreshLocalModels()} disabled={localBusy || !adminToken} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-medium disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 ${localBusy ? 'animate-spin' : ''}`} /> Refresh local runtime
          </button>
        </div>

        <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
          Ollama must be installed and running separately. Model downloads use internet and disk space. Review each model's license and hardware requirements before downloading.
        </div>

        <form onSubmit={pullLocalModel} className="flex flex-col sm:flex-row gap-2">
          <input value={pullModelName} onChange={(event) => setPullModelName(event.target.value)} placeholder="Model name e.g. qwen2.5:0.5b" className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-mono dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" />
          <button type="submit" disabled={!adminToken || !pullModelName.trim() || localBusy} className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
            <Download className="h-3.5 w-3.5" /> {localBusy ? 'Working…' : 'Download model'}
          </button>
        </form>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">Installed local models ({localModels.length})</h3>
          {localModels.length === 0 ? <p className="text-xs text-slate-500">No local models found. Start Ollama and download a model above.</p> : localModels.map((model) => (
            <div key={model.name} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 px-3 py-2 dark:border-slate-800">
              <button type="button" onClick={() => setLocalSelectedModel(model.name)} className="min-w-0 flex-1 text-left">
                <span className="block truncate text-xs font-mono font-semibold text-slate-800 dark:text-slate-100">{model.name}</span>
                <span className="text-[10px] text-slate-500">{model.parameterSize || model.family || 'Local model'} · {(model.size / (1024 ** 3)).toFixed(2)} GB {model.quantization ? `· ${model.quantization}` : ''}</span>
              </button>
              <button type="button" onClick={() => void deleteLocalModel(model.name)} disabled={localBusy} aria-label={`Delete ${model.name}`} className="rounded-md p-2 text-rose-600 hover:bg-rose-50 disabled:opacity-50 dark:hover:bg-rose-500/10"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <select aria-label="Local model for test" value={localSelectedModel} onChange={(event) => setLocalSelectedModel(event.target.value)} className="min-w-0 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100">
            <option value="">Select an installed model</option>
            {localModels.map((model) => <option key={model.name} value={model.name}>{model.name}</option>)}
          </select>
          <button type="button" onClick={() => void runLocalTest()} disabled={!localSelectedModel || !localPrompt.trim() || localBusy} className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900">Test local model</button>
        </div>
        <textarea rows={2} value={localPrompt} onChange={(event) => setLocalPrompt(event.target.value)} className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100" />
        {localError && <p role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">{localError}</p>}
        {localOutput && <div className="whitespace-pre-wrap rounded-lg border border-slate-200 bg-slate-50 p-4 text-xs leading-relaxed dark:border-slate-800 dark:bg-slate-900">{localOutput}</div>}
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
            disabled={runningTest || !testPrompt.trim() || !adminToken}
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
