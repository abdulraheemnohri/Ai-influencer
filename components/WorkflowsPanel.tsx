'use client';

import React, { useState, useEffect } from 'react';
import Markdown from 'react-markdown';
import {
  Workflow,
  Play,
  Plus,
  Trash2,
  Loader2,
  CheckCircle2,
  AlertTriangle,
  Ban,
  Layers,
  Power,
} from 'lucide-react';
import {
  PLATFORMS,
  type AdaptedPostVariant,
  type AiProviderId,
  type AiProviderInfo,
  type PlatformAuthRecord,
  type SocialPlatform,
  type WorkflowAction,
  type WorkflowDefinition,
  type WorkflowRunResult,
  type WorkflowTrigger,
} from '@/lib/studio-types';

interface WorkflowsPanelProps {
  workflows: WorkflowDefinition[];
  onUpdateWorkflows: (next: WorkflowDefinition[]) => void;
  platformAuths: PlatformAuthRecord[];
  brandVoice: string;
  defaultProviderId: AiProviderId;
  defaultModelId: string;
  onQueueGeneratedVariants: (variants: AdaptedPostVariant[]) => void;
}

export default function WorkflowsPanel({
  workflows,
  onUpdateWorkflows,
  platformAuths,
  brandVoice,
  defaultProviderId,
  defaultModelId,
  onQueueGeneratedVariants,
}: WorkflowsPanelProps) {
  const [providers, setProviders] = useState<AiProviderInfo[]>([]);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [runResults, setRunResults] = useState<
    Record<string, WorkflowRunResult>
  >({});
  const [runError, setRunError] = useState<string | null>(null);
  const [queuedNotice, setQueuedNotice] = useState<string | null>(null);

  // New workflow composer
  const [showBuilder, setShowBuilder] = useState(false);
  const [newName, setNewName] = useState('');
  const [newTrigger, setNewTrigger] = useState<WorkflowTrigger>('Campaign Brief');
  const [newAction, setNewAction] = useState<WorkflowAction>(
    'Adapt & Queue to Scheduler'
  );
  const [newProvider, setNewProvider] =
    useState<AiProviderId>(defaultProviderId);
  const [newModel, setNewModel] = useState<string>(defaultModelId);
  const [newPlatforms, setNewPlatforms] = useState<SocialPlatform[]>([
    'Instagram',
    'X',
    'LinkedIn',
  ]);
  const [newGate, setNewGate] = useState(true);
  const [newSampleInput, setNewSampleInput] = useState('');

  useEffect(() => {
    Promise.resolve().then(async () => {
      try {
        const res = await fetch('/api/ai/providers');
        if (!res.ok) return;
        const data = (await res.json()) as { providers?: AiProviderInfo[] };
        if (Array.isArray(data.providers)) setProviders(data.providers);
      } catch {
        // ignore
      }
    });
  }, []);

  const handleRunWorkflow = async (wf: WorkflowDefinition) => {
    if (runningId) return;
    setRunError(null);
    setRunningId(wf.id);
    try {
      const res = await fetch('/api/workflows/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workflow: wf,
          inputText: wf.sampleInput,
          brandVoice,
          platformAuths,
        }),
      });
      const data = (await res.json()) as {
        result?: WorkflowRunResult;
        error?: string;
      };
      if (!res.ok || !data.result) {
        throw new Error(data.error || 'Workflow execution failed.');
      }
      setRunResults((prev) => ({ ...prev, [wf.id]: data.result! }));
      onUpdateWorkflows(
        workflows.map((item) =>
          item.id === wf.id
            ? {
                ...item,
                lastRunAt: new Date().toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
              }
            : item
        )
      );
    } catch (err) {
      setRunError(
        err instanceof Error ? err.message : 'Failed to run workflow.'
      );
    } finally {
      setRunningId(null);
    }
  };

  const handleCreateWorkflow = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || newPlatforms.length === 0) return;
    const created: WorkflowDefinition = {
      id: `wf-${crypto.randomUUID().slice(0, 8)}`,
      name: newName.trim(),
      description: `${newTrigger} -> ${
        newGate ? 'Gemini Decision 1 Gate -> ' : ''
      }${newProvider} (${newModel}) -> ${newAction}`,
      enabled: true,
      trigger: newTrigger,
      providerId: newProvider,
      modelId: newModel,
      targetPlatforms: newPlatforms,
      requireDecisionGate: newGate,
      action: newAction,
      sampleInput:
        newSampleInput.trim() ||
        'Weekly creator breakdown: lighting workflow, audio chain, and sponsor callout.',
    };
    onUpdateWorkflows([created, ...workflows]);
    setNewName('');
    setNewSampleInput('');
    setShowBuilder(false);
  };

  const updateWorkflow = (id: string, patch: Partial<WorkflowDefinition>) => {
    onUpdateWorkflows(
      workflows.map((wf) => (wf.id === id ? { ...wf, ...patch } : wf))
    );
  };

  const selectedBuilderProvider = providers.find((p) => p.id === newProvider);

  return (
    <div className="space-y-6">
      {/* Header */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Creator Automation Workflows
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Chain Triggers, Platform Authorization policies, Gemini Decision 1 safety gates, and any configured AI Provider into repeatable publishing pipelines.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowBuilder((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{showBuilder ? 'Close Builder' : 'New Workflow'}</span>
          </button>
        </div>

        {showBuilder && (
          <form
            onSubmit={handleCreateWorkflow}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-5 space-y-4"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Workflow name (e.g., Daily X + LinkedIn Repurpose)"
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                required
              />
              <select
                aria-label="Workflow trigger"
                value={newTrigger}
                onChange={(e) =>
                  setNewTrigger(e.target.value as WorkflowTrigger)
                }
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <option value="Campaign Brief">Trigger: Campaign Brief</option>
                <option value="Live Trend Signal">Trigger: Live Trend Signal</option>
                <option value="Incoming Comment">Trigger: Incoming Comment</option>
                <option value="Scheduled Slot">Trigger: Scheduled Slot</option>
              </select>
              <select
                aria-label="Workflow action"
                value={newAction}
                onChange={(e) => setNewAction(e.target.value as WorkflowAction)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <option value="Adapt & Queue to Scheduler">
                  Action: Adapt & Queue to Scheduler
                </option>
                <option value="Draft Reply in Engagement Inbox">
                  Action: Draft Reply in Engagement Inbox
                </option>
                <option value="Generate Brand Pitch Brief">
                  Action: Generate Brand Pitch Brief
                </option>
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
              <select
                aria-label="Workflow AI provider"
                value={newProvider}
                onChange={(e) => {
                  const id = e.target.value as AiProviderId;
                  setNewProvider(id);
                  const found = providers.find((p) => p.id === id);
                  if (found) setNewModel(found.defaultModel);
                }}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                {(providers.length > 0
                  ? providers
                  : [
                      {
                        id: 'gemini-free',
                        name: 'Google Gemini (Free Tier)',
                        configured: true,
                        envVar: 'GEMINI_API_KEY',
                      },
                    ]
                ).map((p) => (
                  <option key={p.id} value={p.id}>
                    AI: {p.name} ({p.configured ? 'Ready' : `Needs ${p.envVar}`})
                  </option>
                ))}
              </select>

              <select
                aria-label="Workflow AI model"
                value={newModel}
                onChange={(e) => setNewModel(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs font-mono text-slate-800 dark:text-slate-200"
              >
                {(selectedBuilderProvider?.models || [
                  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen' },
                ]).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newGate}
                  onChange={(e) => setNewGate(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-700 text-indigo-600 dark:text-indigo-400"
                />
                <span>Require Gemini Decision 1 Safety Gate</span>
              </label>
            </div>

            <div className="space-y-1.5">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">
                Target Platforms ({newPlatforms.length} selected)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {PLATFORMS.map((p) => {
                  const active = newPlatforms.includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() =>
                        setNewPlatforms((prev) =>
                          prev.includes(p)
                            ? prev.filter((item) => item !== p)
                            : [...prev, p]
                        )
                      }
                      className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? 'border-indigo-600 bg-indigo-600 text-white'
                          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>

            <textarea
              rows={2}
              value={newSampleInput}
              onChange={(e) => setNewSampleInput(e.target.value)}
              placeholder="Default input payload or trigger brief..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />

            <div className="flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-slate-900 dark:bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-indigo-500"
              >
                Create Workflow
              </button>
            </div>
          </form>
        )}

        {runError && (
          <div className="rounded-lg border border-amber-200 dark:border-amber-500/35 bg-amber-50 dark:bg-amber-500/15 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200">
            {runError}
          </div>
        )}

        {queuedNotice && (
          <div className="rounded-lg border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 px-3.5 py-2.5 text-xs text-emerald-900">
            {queuedNotice}
          </div>
        )}
      </section>

      {/* Workflows List */}
      <div className="space-y-5">
        {workflows.map((wf) => {
          const runResult = runResults[wf.id];
          const isRunning = runningId === wf.id;
          const providerMeta = providers.find((p) => p.id === wf.providerId);

          return (
            <article
              key={wf.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Workflow className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
                    <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                      {wf.name}
                    </h2>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{wf.description}</p>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-1">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {wf.trigger}
                    </span>
                    <span aria-hidden="true">→</span>
                    <span>
                      Auth ({wf.targetPlatforms.join(', ')})
                    </span>
                    {wf.requireDecisionGate && (
                      <>
                        <span aria-hidden="true">→</span>
                        <span>Decision 1 Gate</span>
                      </>
                    )}
                    <span aria-hidden="true">→</span>
                    <span className="font-mono text-indigo-700 dark:text-indigo-300">
                      {wf.providerId}/{wf.modelId}
                    </span>
                    <span aria-hidden="true">→</span>
                    <span>{wf.action}</span>
                    {wf.lastRunAt && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">
                          Last run {wf.lastRunAt}
                        </span>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      updateWorkflow(wf.id, { enabled: !wf.enabled })
                    }
                    className={`inline-flex items-center gap-1 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                      wf.enabled
                        ? 'border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>{wf.enabled ? 'Enabled' : 'Paused'}</span>
                  </button>

                  <button
                    type="button"
                    disabled={!wf.enabled || Boolean(runningId)}
                    onClick={() => handleRunWorkflow(wf)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                  >
                    {isRunning ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    <span>{isRunning ? 'Executing...' : 'Run Now'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      onUpdateWorkflows(workflows.filter((w) => w.id !== wf.id))
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-1.5 text-slate-400 hover:text-red-600"
                    aria-label={`Delete ${wf.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                <div className="md:col-span-4 grid grid-cols-2 gap-2">
                  <select
                    aria-label={`AI provider for ${wf.name}`}
                    value={wf.providerId}
                    onChange={(e) => {
                      const nextProv = e.target.value as AiProviderId;
                      const found = providers.find((p) => p.id === nextProv);
                      updateWorkflow(wf.id, {
                        providerId: nextProv,
                        modelId: found ? found.defaultModel : wf.modelId,
                      });
                    }}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
                  >
                    {(providers.length > 0
                      ? providers
                      : [{ id: 'gemini-free', name: 'Gemini Free Tier' }]
                    ).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label={`Model for ${wf.name}`}
                    value={wf.modelId}
                    onChange={(e) =>
                      updateWorkflow(wf.id, { modelId: e.target.value })
                    }
                    className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-2 text-xs font-mono text-slate-800 dark:text-slate-200"
                  >
                    {(providerMeta?.models || [
                      { id: wf.modelId, label: wf.modelId },
                    ]).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <textarea
                  rows={2}
                  value={wf.sampleInput}
                  onChange={(e) =>
                    updateWorkflow(wf.id, { sampleInput: e.target.value })
                  }
                  className="md:col-span-8 w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                />
              </div>

              {/* Execution Trace & Output */}
              {runResult && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-4 space-y-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Workflow Execution Trace
                    </p>
                    <div className="space-y-1.5">
                      {runResult.steps.map((step, i) => (
                        <div
                          key={i}
                          className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300"
                        >
                          {step.status === 'passed' ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
                          ) : step.status === 'gated' ? (
                            <AlertTriangle className="h-3.5 w-3.5 text-amber-600 mt-0.5 shrink-0" />
                          ) : (
                            <Ban className="h-3.5 w-3.5 text-red-600 dark:text-red-400 mt-0.5 shrink-0" />
                          )}
                          <div>
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {step.step}:{' '}
                            </span>
                            <span>{step.detail}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-4 prose prose-sm prose-slate dark:prose-invert max-w-none">
                    <Markdown>{runResult.outputPreview}</Markdown>
                  </div>

                  {runResult.generatedVariants &&
                    runResult.generatedVariants.length > 0 && (
                      <div className="flex items-center justify-between gap-3 pt-1">
                        <span className="text-xs text-slate-600 dark:text-slate-400 tabular-nums">
                          {runResult.generatedVariants.length} adapted platform posts ready
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            onQueueGeneratedVariants(
                              runResult.generatedVariants!
                            );
                            setQueuedNotice(
                              `Queued ${runResult.generatedVariants!.length} posts into Multi-Scheduler.`
                            );
                            setTimeout(() => setQueuedNotice(null), 2500);
                          }}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-indigo-500"
                        >
                          <Layers className="h-3.5 w-3.5" />
                          <span>Push to Multi-Scheduler</span>
                        </button>
                      </div>
                    )}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
