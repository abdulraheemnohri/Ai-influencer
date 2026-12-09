'use client';

import React, { useState, useEffect, useCallback, useId } from 'react';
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
  GripVertical,
  ChevronUp,
  ChevronDown,
  Copy,
  Sparkles,
  ShieldAlert,
  KeyRound,
  CalendarCheck,
  Flame,
  MessageSquare,
  Inbox,
  FileText,
  Cpu,
  SlidersHorizontal,
  Download,
  Upload,
  RotateCcw,
  ArrowRight,
  X,
  Settings2,
  Check,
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
  type WorkflowPipelineStep,
  type WorkflowRunResult,
  type WorkflowStepType,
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

interface PaletteTemplate {
  type: WorkflowStepType;
  title: string;
  subtitle: string;
  iconKey: string;
  badgeLabel: string;
  defaultConfig: WorkflowPipelineStep['config'];
}

const PALETTE_STEP_TEMPLATES: PaletteTemplate[] = [
  // Triggers
  {
    type: 'trigger',
    title: 'Campaign Brief Ingest',
    subtitle: 'Accepts raw text concepts, video outlines, or product specs',
    iconKey: 'Sparkles',
    badgeLabel: 'Trigger',
    defaultConfig: { triggerType: 'Campaign Brief' },
  },
  {
    type: 'trigger',
    title: 'Live Trend Signal',
    subtitle: 'Captures breakout topic signals with high viral velocity',
    iconKey: 'Flame',
    badgeLabel: 'Trigger',
    defaultConfig: { triggerType: 'Live Trend Signal' },
  },
  {
    type: 'trigger',
    title: 'Incoming Comment / DM',
    subtitle: 'Captures audience questions, brand collab requests, or comments',
    iconKey: 'MessageSquare',
    badgeLabel: 'Trigger',
    defaultConfig: { triggerType: 'Incoming Comment' },
  },
  {
    type: 'trigger',
    title: 'Scheduled Slot Window',
    subtitle: 'Triggers when a creator calendar or queue window opens',
    iconKey: 'CalendarCheck',
    badgeLabel: 'Trigger',
    defaultConfig: { triggerType: 'Scheduled Slot' },
  },
  // Gates & Filters
  {
    type: 'gate',
    title: 'Gemini Decision 1 Safety Gate',
    subtitle: 'Calibrated AI check for safety, spam rejection & CTA readiness',
    iconKey: 'ShieldAlert',
    badgeLabel: 'Safety Gate',
    defaultConfig: { gateType: 'decision-1', thresholdScore: 70 },
  },
  {
    type: 'gate',
    title: 'Platform Auth & Rate Cap Gate',
    subtitle: 'Verifies live OAuth connection, daily post limits, and role policies',
    iconKey: 'KeyRound',
    badgeLabel: 'Auth Gate',
    defaultConfig: { gateType: 'platform-auth' },
  },
  {
    type: 'gate',
    title: 'Brand Tone & Safety Filter',
    subtitle: 'Ensures tone complies with personal creator guidelines',
    iconKey: 'ShieldAlert',
    badgeLabel: 'Brand Filter',
    defaultConfig: { gateType: 'brand-safety', thresholdScore: 80 },
  },
  // AI Transformers
  {
    type: 'ai',
    title: 'Multi-Platform Native Repurposer',
    subtitle: 'Generates tailored copy: X threads, IG visual copy, LinkedIn notes',
    iconKey: 'Cpu',
    badgeLabel: 'AI Model',
    defaultConfig: {
      providerId: 'gemini-free',
      modelId: 'gemini-4-hydrogen',
      targetPlatforms: ['Instagram', 'X', 'LinkedIn'],
    },
  },
  {
    type: 'ai',
    title: 'Viral Hook & Curiosity Expander',
    subtitle: 'Synthesizes 3 punchy opening hooks optimized for retention',
    iconKey: 'Sparkles',
    badgeLabel: 'AI Model',
    defaultConfig: {
      providerId: 'gemini-free',
      modelId: 'gemini-4-hydrogen',
      customInstruction: 'Focus on high-curiosity opening hooks with strong payoff.',
    },
  },
  {
    type: 'ai',
    title: 'Voice-Matched Audience Replier',
    subtitle: 'Drafts authentic, conversational replies in the creator voice',
    iconKey: 'MessageSquare',
    badgeLabel: 'AI Model',
    defaultConfig: {
      providerId: 'gemini-free',
      modelId: 'gemini-3.1-flash-lite',
    },
  },
  // Actions
  {
    type: 'action',
    title: 'Queue to Peak Traffic Scheduler',
    subtitle: 'Calculates optimal peak slot, checks collisions, and queues',
    iconKey: 'CalendarCheck',
    badgeLabel: 'Action',
    defaultConfig: { actionType: 'Adapt & Queue to Scheduler' },
  },
  {
    type: 'action',
    title: 'Draft in Engagement Inbox',
    subtitle: 'Sends reply draft to inbox for 1-tap creator confirmation',
    iconKey: 'Inbox',
    badgeLabel: 'Action',
    defaultConfig: { actionType: 'Draft Reply in Engagement Inbox' },
  },
  {
    type: 'action',
    title: 'Generate Brand Pitch Brief',
    subtitle: 'Compiles formatted sponsor outreach brief ready for pitch',
    iconKey: 'FileText',
    badgeLabel: 'Action',
    defaultConfig: { actionType: 'Generate Brand Pitch Brief' },
  },
];

function getStepIcon(iconKey: string, type: WorkflowStepType) {
  switch (iconKey) {
    case 'Flame':
      return <Flame className="h-4 w-4 text-orange-500" />;
    case 'MessageSquare':
      return <MessageSquare className="h-4 w-4 text-emerald-500" />;
    case 'CalendarCheck':
      return <CalendarCheck className="h-4 w-4 text-cyan-500" />;
    case 'ShieldAlert':
      return <ShieldAlert className="h-4 w-4 text-amber-500" />;
    case 'KeyRound':
      return <KeyRound className="h-4 w-4 text-purple-500" />;
    case 'Cpu':
      return <Cpu className="h-4 w-4 text-indigo-500" />;
    case 'Inbox':
      return <Inbox className="h-4 w-4 text-blue-500" />;
    case 'FileText':
      return <FileText className="h-4 w-4 text-teal-500" />;
    case 'Sparkles':
    default:
      if (type === 'trigger') return <Sparkles className="h-4 w-4 text-emerald-500" />;
      if (type === 'gate') return <ShieldAlert className="h-4 w-4 text-amber-500" />;
      if (type === 'ai') return <Cpu className="h-4 w-4 text-indigo-500" />;
      return <CalendarCheck className="h-4 w-4 text-cyan-500" />;
  }
}

function getTypeBadgeStyle(type: WorkflowStepType) {
  switch (type) {
    case 'trigger':
      return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20';
    case 'gate':
      return 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20';
    case 'ai':
      return 'bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border-indigo-500/20';
    case 'action':
      return 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/20';
    default:
      return 'bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20';
  }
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
  const [activeWorkflowId, setActiveWorkflowId] = useState<string>(
    workflows[0]?.id || 'wf-1'
  );
  const [runningId, setRunningId] = useState<string | null>(null);
  const [runResults, setRunResults] = useState<Record<string, WorkflowRunResult>>({});
  const [runError, setRunError] = useState<string | null>(null);
  const [queuedNotice, setQueuedNotice] = useState<string | null>(null);

  // Active view: 'canvas' = Drag and Drop Pipeline Canvas, 'catalog' = All Workflows List
  const [activeView, setActiveView] = useState<'canvas' | 'catalog'>('canvas');

  // Drag and Drop state
  const [draggedPaletteTemplate, setDraggedPaletteTemplate] = useState<PaletteTemplate | null>(null);
  const [draggedStepIndex, setDraggedStepIndex] = useState<number | null>(null);
  const [dropHoverIndex, setDropHoverIndex] = useState<number | null>(null);

  // Step Inspector modal state
  const [inspectingStep, setInspectingStep] = useState<{
    step: WorkflowPipelineStep;
    index: number;
  } | null>(null);

  // Pipeline Input runner state
  const [testPayload, setTestPayload] = useState<string>(
    workflows[0]?.sampleInput || ''
  );

  // Selected workflow reference
  const selectedWf =
    workflows.find((w) => w.id === activeWorkflowId) || workflows[0];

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

  // Ensure selected workflow has initialized pipelineSteps
  const ensurePipelineSteps = useCallback(
    (wf: WorkflowDefinition): WorkflowPipelineStep[] => {
      if (Array.isArray(wf.pipelineSteps) && wf.pipelineSteps.length > 0) {
        return wf.pipelineSteps;
      }
      return [
        {
          id: `step-${crypto.randomUUID().slice(0, 6)}`,
          type: 'trigger',
          title: `${wf.trigger} Input`,
          subtitle: `Ingests creator payload (${wf.trigger})`,
          iconKey: 'Sparkles',
          enabled: true,
          config: { triggerType: wf.trigger },
        },
        {
          id: `step-${crypto.randomUUID().slice(0, 6)}`,
          type: 'gate',
          title: wf.requireDecisionGate ? 'Gemini Decision 1 Safety Gate' : 'Platform Auth & Policy Gate',
          subtitle: wf.requireDecisionGate
            ? 'Calibrated rubric check for brand safety & CTA readiness'
            : 'Verifies platform authorizations and rate limits',
          iconKey: wf.requireDecisionGate ? 'ShieldAlert' : 'KeyRound',
          enabled: true,
          config: {
            gateType: wf.requireDecisionGate ? 'decision-1' : 'platform-auth',
            thresholdScore: 70,
          },
        },
        {
          id: `step-${crypto.randomUUID().slice(0, 6)}`,
          type: 'ai',
          title: 'AI Synthesis Step',
          subtitle: `Processes with ${wf.providerId} (${wf.modelId})`,
          iconKey: 'Cpu',
          enabled: true,
          config: {
            providerId: wf.providerId,
            modelId: wf.modelId,
            targetPlatforms: wf.targetPlatforms,
          },
        },
        {
          id: `step-${crypto.randomUUID().slice(0, 6)}`,
          type: 'action',
          title: wf.action,
          subtitle: 'Dispatches finalized output to destination system',
          iconKey: 'CalendarCheck',
          enabled: true,
          config: { actionType: wf.action },
        },
      ];
    },
    []
  );

  const currentPipelineSteps = selectedWf ? ensurePipelineSteps(selectedWf) : [];

  // Update pipeline steps of current workflow
  const updateCurrentPipelineSteps = (nextSteps: WorkflowPipelineStep[]) => {
    if (!selectedWf) return;
    const updated: WorkflowDefinition = {
      ...selectedWf,
      pipelineSteps: nextSteps,
    };
    onUpdateWorkflows(workflows.map((w) => (w.id === selectedWf.id ? updated : w)));
  };

  // --- Drag and Drop Handlers ---
  const handleDragStartFromPalette = (e: React.DragEvent, template: PaletteTemplate) => {
    setDraggedPaletteTemplate(template);
    setDraggedStepIndex(null);
    e.dataTransfer.setData('text/plain', 'palette');
    e.dataTransfer.effectAllowed = 'copy';
  };

  const handleDragStartExistingStep = (e: React.DragEvent, index: number) => {
    setDraggedStepIndex(index);
    setDraggedPaletteTemplate(null);
    e.dataTransfer.setData('text/plain', 'reorder');
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOverTarget = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = draggedPaletteTemplate ? 'copy' : 'move';
    if (dropHoverIndex !== targetIndex) {
      setDropHoverIndex(targetIndex);
    }
  };

  const handleDragLeaveTarget = () => {
    setDropHoverIndex(null);
  };

  const handleDropOnTarget = (e: React.DragEvent, targetIndex: number) => {
    e.preventDefault();
    setDropHoverIndex(null);

    // Dropping new template from palette
    if (draggedPaletteTemplate) {
      const newStep: WorkflowPipelineStep = {
        id: `step-${crypto.randomUUID().slice(0, 8)}`,
        type: draggedPaletteTemplate.type,
        title: draggedPaletteTemplate.title,
        subtitle: draggedPaletteTemplate.subtitle,
        iconKey: draggedPaletteTemplate.iconKey,
        enabled: true,
        config: { ...draggedPaletteTemplate.defaultConfig },
      };
      const copy = [...currentPipelineSteps];
      copy.splice(targetIndex, 0, newStep);
      updateCurrentPipelineSteps(copy);
      setDraggedPaletteTemplate(null);
      return;
    }

    // Reordering existing step
    if (draggedStepIndex !== null && draggedStepIndex !== targetIndex) {
      const copy = [...currentPipelineSteps];
      const [moved] = copy.splice(draggedStepIndex, 1);
      const insertAt = targetIndex > draggedStepIndex ? targetIndex - 1 : targetIndex;
      copy.splice(insertAt, 0, moved);
      updateCurrentPipelineSteps(copy);
      setDraggedStepIndex(null);
    }
  };

  const handleMoveStep = (fromIndex: number, direction: 'up' | 'down') => {
    const toIndex = direction === 'up' ? fromIndex - 1 : fromIndex + 1;
    if (toIndex < 0 || toIndex >= currentPipelineSteps.length) return;
    const copy = [...currentPipelineSteps];
    const [moved] = copy.splice(fromIndex, 1);
    copy.splice(toIndex, 0, moved);
    updateCurrentPipelineSteps(copy);
  };

  const handleDeleteStep = (index: number) => {
    if (currentPipelineSteps.length <= 1) return;
    const copy = currentPipelineSteps.filter((_, i) => i !== index);
    updateCurrentPipelineSteps(copy);
  };

  const handleDuplicateStep = (index: number) => {
    const stepToCopy = currentPipelineSteps[index];
    if (!stepToCopy) return;
    const duplicated: WorkflowPipelineStep = {
      ...stepToCopy,
      id: `step-${crypto.randomUUID().slice(0, 8)}`,
      title: `${stepToCopy.title} (Copy)`,
    };
    const copy = [...currentPipelineSteps];
    copy.splice(index + 1, 0, duplicated);
    updateCurrentPipelineSteps(copy);
  };

  const handleToggleStepEnabled = (index: number) => {
    const copy = currentPipelineSteps.map((s, i) =>
      i === index ? { ...s, enabled: !s.enabled } : s
    );
    updateCurrentPipelineSteps(copy);
  };

  // Add step directly to end from palette
  const handleAddFromPalette = (template: PaletteTemplate) => {
    const newStep: WorkflowPipelineStep = {
      id: `step-${crypto.randomUUID().slice(0, 8)}`,
      type: template.type,
      title: template.title,
      subtitle: template.subtitle,
      iconKey: template.iconKey,
      enabled: true,
      config: { ...template.defaultConfig },
    };
    updateCurrentPipelineSteps([...currentPipelineSteps, newStep]);
  };

  // --- Run Workflow Execution ---
  const handleRunActiveWorkflow = async () => {
    if (!selectedWf || runningId) return;
    setRunError(null);
    setQueuedNotice(null);
    setRunningId(selectedWf.id);

    try {
      const activePayload = testPayload.trim() || selectedWf.sampleInput;
      const wfWithSteps: WorkflowDefinition = {
        ...selectedWf,
        sampleInput: activePayload,
        pipelineSteps: currentPipelineSteps,
      };

      const res = await fetch('/api/workflows/execute', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workflow: wfWithSteps,
          inputText: activePayload,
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

      setRunResults((prev) => ({ ...prev, [selectedWf.id]: data.result! }));
      onUpdateWorkflows(
        workflows.map((item) =>
          item.id === selectedWf.id
            ? {
                ...item,
                pipelineSteps: currentPipelineSteps,
                lastRunAt: new Date().toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
              }
            : item
        )
      );
    } catch (err) {
      setRunError(err instanceof Error ? err.message : 'Failed to execute workflow.');
    } finally {
      setRunningId(null);
    }
  };

  // Export Workflow as JSON
  const handleExportWorkflow = () => {
    if (!selectedWf) return;
    const wfExport = {
      ...selectedWf,
      pipelineSteps: currentPipelineSteps,
      exportedAt: new Date().toISOString(),
    };
    const blob = new Blob([JSON.stringify(wfExport, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedWf.name.toLowerCase().replace(/\s+/g, '-')}-workflow.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Import Workflow from JSON
  const handleImportWorkflow = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string) as WorkflowDefinition;
        if (!parsed.name) throw new Error('Invalid workflow JSON file.');
        const imported: WorkflowDefinition = {
          ...parsed,
          id: `wf-${crypto.randomUUID().slice(0, 8)}`,
          name: `${parsed.name} (Imported)`,
        };
        onUpdateWorkflows([imported, ...workflows]);
        setActiveWorkflowId(imported.id);
      } catch (err) {
        setRunError(err instanceof Error ? err.message : 'Invalid JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // Create brand new blank workflow
  const handleCreateNewWorkflow = () => {
    const newWf: WorkflowDefinition = {
      id: `wf-${crypto.randomUUID().slice(0, 8)}`,
      name: `Custom Pipeline ${workflows.length + 1}`,
      description: 'Drag & drop customizable creator automation pipeline',
      enabled: true,
      trigger: 'Campaign Brief',
      providerId: defaultProviderId,
      modelId: defaultModelId,
      targetPlatforms: ['Instagram', 'X', 'LinkedIn'],
      requireDecisionGate: true,
      action: 'Adapt & Queue to Scheduler',
      sampleInput: 'Describe your content topic or creator brief here...',
      pipelineSteps: [
        {
          id: `step-${crypto.randomUUID().slice(0, 6)}`,
          type: 'trigger',
          title: 'Campaign Brief Ingest',
          subtitle: 'Ingests topic concepts & creator thoughts',
          iconKey: 'Sparkles',
          enabled: true,
          config: { triggerType: 'Campaign Brief' },
        },
        {
          id: `step-${crypto.randomUUID().slice(0, 6)}`,
          type: 'gate',
          title: 'Gemini Decision 1 Safety Rubric',
          subtitle: 'Scores brand safety & CTA readiness',
          iconKey: 'ShieldAlert',
          enabled: true,
          config: { gateType: 'decision-1', thresholdScore: 70 },
        },
        {
          id: `step-${crypto.randomUUID().slice(0, 6)}`,
          type: 'ai',
          title: 'Multi-Platform Native Repurposer',
          subtitle: 'Generates tailored drafts for selected platforms',
          iconKey: 'Cpu',
          enabled: true,
          config: {
            providerId: defaultProviderId,
            modelId: defaultModelId,
            targetPlatforms: ['Instagram', 'X', 'LinkedIn'],
          },
        },
        {
          id: `step-${crypto.randomUUID().slice(0, 6)}`,
          type: 'action',
          title: 'Queue to Peak Traffic Scheduler',
          subtitle: 'Assigns optimal peak slot with anti-collision protection',
          iconKey: 'CalendarCheck',
          enabled: true,
          config: { actionType: 'Adapt & Queue to Scheduler' },
        },
      ],
    };
    onUpdateWorkflows([newWf, ...workflows]);
    setActiveWorkflowId(newWf.id);
  };

  // Delete current workflow
  const handleDeleteCurrentWorkflow = () => {
    if (workflows.length <= 1) return;
    const remaining = workflows.filter((w) => w.id !== selectedWf.id);
    onUpdateWorkflows(remaining);
    setActiveWorkflowId(remaining[0].id);
  };

  const currentResult = selectedWf ? runResults[selectedWf.id] : undefined;

  return (
    <div className="space-y-6">
      {/* Top Banner & Mode Switcher */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <Workflow className="h-4 w-4" />
              </span>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                Drag &amp; Drop Creator Automation Workflows
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Visually assemble multi-step pipelines: Drag triggers, Decision 1 safety gates, multi-provider AI transformers, and peak scheduler actions into automated publishing workflows.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveView('canvas')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeView === 'canvas'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Pipeline Canvas</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveView('catalog')}
              className={`min-h-[36px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                activeView === 'catalog'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <Workflow className="h-3.5 w-3.5" />
              <span>All Pipelines ({workflows.length})</span>
            </button>

            <button
              type="button"
              onClick={handleCreateNewWorkflow}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Pipeline</span>
            </button>
          </div>
        </div>

        {/* Workflow Selector Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-2 overflow-x-auto py-1 max-w-full">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 shrink-0">
              Active Pipeline:
            </span>
            {workflows.map((wf) => {
              const active = wf.id === selectedWf?.id;
              return (
                <button
                  key={wf.id}
                  type="button"
                  onClick={() => {
                    setActiveWorkflowId(wf.id);
                    setTestPayload(wf.sampleInput || '');
                  }}
                  className={`min-h-[32px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-xs'
                      : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      wf.enabled ? 'bg-emerald-500' : 'bg-slate-400'
                    }`}
                  />
                  <span>{wf.name}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleExportWorkflow}
              title="Export Workflow JSON"
              className="min-h-[32px] inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Download className="h-3 w-3" />
              <span>Export JSON</span>
            </button>

            <label className="min-h-[32px] inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
              <Upload className="h-3 w-3" />
              <span>Import JSON</span>
              <input
                type="file"
                accept=".json"
                onChange={handleImportWorkflow}
                className="hidden"
              />
            </label>

            {workflows.length > 1 && (
              <button
                type="button"
                onClick={handleDeleteCurrentWorkflow}
                title="Delete this workflow"
                className="min-h-[32px] inline-flex items-center gap-1 rounded-md border border-rose-200 dark:border-rose-900/50 px-2.5 py-1 text-[11px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors"
              >
                <Trash2 className="h-3 w-3" />
                <span>Delete</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main Drag-and-Drop Canvas View */}
      {activeView === 'canvas' && selectedWf && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Column: Draggable Step Library / Palette */}
          <div className="lg:col-span-4 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <GripVertical className="h-4 w-4 text-slate-400" />
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Step Library (Drag onto Canvas)
                  </h2>
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  {PALETTE_STEP_TEMPLATES.length} templates
                </span>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                Drag any block onto the pipeline drop targets, or click the <span className="font-semibold">+ Add</span> button to append to your workflow.
              </p>

              <div className="space-y-2 pt-1 max-h-[600px] overflow-y-auto pr-1">
                {PALETTE_STEP_TEMPLATES.map((tmpl) => (
                  <div
                    key={tmpl.title}
                    draggable
                    onDragStart={(e) => handleDragStartFromPalette(e, tmpl)}
                    className="group relative flex items-start gap-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-900/60 p-3 hover:border-indigo-400 dark:hover:border-indigo-500 transition-all cursor-grab active:cursor-grabbing hover:shadow-xs"
                  >
                    <div className="mt-0.5 shrink-0">
                      {getStepIcon(tmpl.iconKey, tmpl.type)}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 leading-tight">
                          {tmpl.title}
                        </span>
                        <span
                          className={`text-[9px] font-mono font-semibold px-1.5 py-0.2 rounded border ${getTypeBadgeStyle(
                            tmpl.type
                          )}`}
                        >
                          {tmpl.badgeLabel}
                        </span>
                      </div>
                      <p className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-snug line-clamp-2">
                        {tmpl.subtitle}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddFromPalette(tmpl)}
                      title="Add to end of pipeline"
                      className="opacity-0 group-hover:opacity-100 min-h-[26px] px-1.5 rounded bg-indigo-600 text-white text-[10px] font-semibold flex items-center gap-0.5 transition-opacity shrink-0"
                    >
                      <Plus className="h-3 w-3" />
                      <span>Add</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Quick Template Presets */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-4 space-y-2.5 text-xs">
              <p className="font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                <span>Pre-Built Creator Templates</span>
              </p>
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const preset = [
                      PALETTE_STEP_TEMPLATES[0], // Brief
                      PALETTE_STEP_TEMPLATES[4], // Decision 1
                      PALETTE_STEP_TEMPLATES[7], // Repurposer
                      PALETTE_STEP_TEMPLATES[5], // Auth gate
                      PALETTE_STEP_TEMPLATES[10], // Queue action
                    ].map((t, idx) => ({
                      id: `step-${idx + 1}`,
                      type: t.type,
                      title: t.title,
                      subtitle: t.subtitle,
                      iconKey: t.iconKey,
                      enabled: true,
                      config: { ...t.defaultConfig },
                    }));
                    updateCurrentPipelineSteps(preset);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                >
                  <p className="font-medium text-slate-800 dark:text-slate-200 text-[11px]">
                    1. 10-Platform Viral Launch
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Brief → Decision 1 → Repurpose → Auth Check → Peak Queue
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const preset = [
                      PALETTE_STEP_TEMPLATES[1], // Trend
                      PALETTE_STEP_TEMPLATES[8], // Viral hook
                      PALETTE_STEP_TEMPLATES[7], // Repurposer
                      PALETTE_STEP_TEMPLATES[10], // Queue action
                    ].map((t, idx) => ({
                      id: `step-${idx + 1}`,
                      type: t.type,
                      title: t.title,
                      subtitle: t.subtitle,
                      iconKey: t.iconKey,
                      enabled: true,
                      config: { ...t.defaultConfig },
                    }));
                    updateCurrentPipelineSteps(preset);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                >
                  <p className="font-medium text-slate-800 dark:text-slate-200 text-[11px]">
                    2. High-Velocity Trend Hunter
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Trend Signal → Hook Expander → Multi-Post → Scheduler
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const preset = [
                      PALETTE_STEP_TEMPLATES[2], // Incoming DM/Comment
                      PALETTE_STEP_TEMPLATES[6], // Brand tone & safety
                      PALETTE_STEP_TEMPLATES[9], // Voice replier
                      PALETTE_STEP_TEMPLATES[11], // Inbox draft
                    ].map((t, idx) => ({
                      id: `step-${idx + 1}`,
                      type: t.type,
                      title: t.title,
                      subtitle: t.subtitle,
                      iconKey: t.iconKey,
                      enabled: true,
                      config: { ...t.defaultConfig },
                    }));
                    updateCurrentPipelineSteps(preset);
                  }}
                  className="w-full text-left px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                >
                  <p className="font-medium text-slate-800 dark:text-slate-200 text-[11px]">
                    3. DM &amp; Comment Auto-Triage
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400">
                    Comment Ingest → Spam/Tone Filter → Voice Replier → Inbox Draft
                  </p>
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Interactive Drag & Drop Pipeline Canvas */}
          <div className="lg:col-span-8 space-y-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div className="space-y-0.5">
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <span>{selectedWf.name}</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      {currentPipelineSteps.length} steps
                    </span>
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Drag handles to reorder execution sequence · Click any step to configure
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const updated = { ...selectedWf, enabled: !selectedWf.enabled };
                      onUpdateWorkflows(
                        workflows.map((w) => (w.id === selectedWf.id ? updated : w))
                      );
                    }}
                    className={`min-h-[30px] inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                      selectedWf.enabled
                        ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/20'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                    }`}
                  >
                    <Power className="h-3 w-3" />
                    <span>{selectedWf.enabled ? 'Enabled' : 'Disabled'}</span>
                  </button>
                </div>
              </div>

              {/* Pipeline Sequence Canvas */}
              <div className="space-y-2 relative">
                {/* Initial Drop Target */}
                <div
                  onDragOver={(e) => handleDragOverTarget(e, 0)}
                  onDragLeave={handleDragLeaveTarget}
                  onDrop={(e) => handleDropOnTarget(e, 0)}
                  className={`border-2 border-dashed rounded-lg py-1.5 px-3 text-center transition-all ${
                    dropHoverIndex === 0
                      ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 scale-[1.01]'
                      : 'border-transparent text-transparent hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-400'
                  }`}
                >
                  <p className="text-[11px] font-semibold">
                    + Drop step here to execute first
                  </p>
                </div>

                {/* Steps List */}
                {currentPipelineSteps.map((step, idx) => {
                  const isHovered = dropHoverIndex === idx + 1;
                  return (
                    <React.Fragment key={step.id}>
                      <div
                        draggable
                        onDragStart={(e) => handleDragStartExistingStep(e, idx)}
                        className={`group relative rounded-xl border transition-all ${
                          step.enabled
                            ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#070B14] shadow-xs'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 opacity-60'
                        } hover:border-indigo-400 dark:hover:border-indigo-500`}
                      >
                        <div className="p-3.5 flex items-center gap-3">
                          {/* Drag Handle */}
                          <div
                            title="Drag to reorder step"
                            className="cursor-grab active:cursor-grabbing text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 shrink-0"
                          >
                            <GripVertical className="h-4 w-4" />
                          </div>

                          {/* Step Index & Type Icon */}
                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-mono text-xs font-bold text-slate-400 w-5">
                              #{idx + 1}
                            </span>
                            <div className="p-1.5 rounded-lg bg-slate-100 dark:bg-slate-800">
                              {getStepIcon(step.iconKey, step.type)}
                            </div>
                          </div>

                          {/* Step Content */}
                          <div
                            onClick={() => setInspectingStep({ step, index: idx })}
                            className="min-w-0 flex-1 cursor-pointer select-none space-y-0.5"
                          >
                            <div className="flex items-center gap-2 flex-wrap">
                              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors">
                                {step.title}
                              </h3>
                              <span
                                className={`text-[9px] font-mono font-semibold px-1.5 py-0.2 rounded border ${getTypeBadgeStyle(
                                  step.type
                                )}`}
                              >
                                {step.type.toUpperCase()}
                              </span>
                              {!step.enabled && (
                                <span className="text-[9px] font-mono text-amber-600 dark:text-amber-400 font-semibold">
                                  (Bypassed)
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {step.subtitle}
                            </p>
                          </div>

                          {/* Step Controls */}
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleMoveStep(idx, 'up')}
                              disabled={idx === 0}
                              title="Move step up"
                              className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                            >
                              <ChevronUp className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleMoveStep(idx, 'down')}
                              disabled={idx === currentPipelineSteps.length - 1}
                              title="Move step down"
                              className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                            >
                              <ChevronDown className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setInspectingStep({ step, index: idx })}
                              title="Configure step parameters"
                              className="p-1 rounded text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
                            >
                              <Settings2 className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDuplicateStep(idx)}
                              title="Duplicate step"
                              className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDeleteStep(idx)}
                              disabled={currentPipelineSteps.length <= 1}
                              title="Delete step"
                              className="p-1 rounded text-slate-400 hover:text-rose-600 disabled:opacity-30"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Drop Target Between Steps */}
                      <div
                        onDragOver={(e) => handleDragOverTarget(e, idx + 1)}
                        onDragLeave={handleDragLeaveTarget}
                        onDrop={(e) => handleDropOnTarget(e, idx + 1)}
                        className={`border-2 border-dashed rounded-lg py-1 px-3 text-center transition-all ${
                          isHovered
                            ? 'border-indigo-500 bg-indigo-50/60 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 scale-[1.01]'
                            : 'border-transparent text-transparent hover:border-slate-300 dark:hover:border-slate-700 hover:text-slate-400'
                        }`}
                      >
                        <p className="text-[10px] font-semibold">
                          + Drop step here (between #{idx + 1} and #{idx + 2})
                        </p>
                      </div>
                    </React.Fragment>
                  );
                })}
              </div>
            </div>

            {/* Live Pipeline Test Runner */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <h3 className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                    <Play className="h-4 w-4 text-emerald-500" />
                    <span>Run Pipeline Live Test</span>
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Executes every step sequentially through the backend engine, evaluating Decision 1 gates and live AI models.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleRunActiveWorkflow}
                  disabled={Boolean(runningId)}
                  className="min-h-[38px] inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors shadow-xs"
                >
                  {runningId === selectedWf.id ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Executing Pipeline...</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-4 w-4 fill-current" />
                      <span>Execute Workflow</span>
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Input Creator Payload / Brief:
                </label>
                <textarea
                  value={testPayload}
                  onChange={(e) => setTestPayload(e.target.value)}
                  rows={3}
                  placeholder="Enter campaign brief, video idea, or audience comment context..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3 text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 resize-y"
                />
              </div>

              {runError && (
                <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{runError}</p>
                </div>
              )}

              {queuedNotice && (
                <div className="rounded-lg border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/30 p-3 flex items-start gap-2.5 text-xs text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                  <p className="leading-relaxed">{queuedNotice}</p>
                </div>
              )}

              {/* Execution Step-by-Step Diagnostic Trace */}
              {currentResult && (
                <div className="space-y-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      Execution Diagnostic Trace ({currentResult.steps.length} steps)
                    </p>
                    <span className="font-mono text-[10px] text-slate-400">
                      Ran at {new Date(currentResult.ranAt).toLocaleTimeString()} · Provider: {currentResult.providerUsed}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {currentResult.steps.map((st, i) => (
                      <div
                        key={st.step + i}
                        className={`rounded-lg border p-3 flex items-start gap-3 text-xs ${
                          st.status === 'passed'
                            ? 'border-emerald-200 dark:border-emerald-900/40 bg-emerald-50/50 dark:bg-emerald-950/20 text-slate-800 dark:text-slate-200'
                            : st.status === 'gated'
                            ? 'border-amber-200 dark:border-amber-900/40 bg-amber-50/50 dark:bg-amber-950/20 text-slate-800 dark:text-slate-200'
                            : 'border-rose-200 dark:border-rose-900/40 bg-rose-50/50 dark:bg-rose-950/20 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">
                          {st.status === 'passed' ? (
                            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                          ) : st.status === 'gated' ? (
                            <AlertTriangle className="h-4 w-4 text-amber-500" />
                          ) : (
                            <Ban className="h-4 w-4 text-rose-500" />
                          )}
                        </div>
                        <div className="space-y-0.5 flex-1 min-w-0">
                          <p className="font-semibold">{st.step}</p>
                          <p className="text-slate-600 dark:text-slate-400 leading-relaxed">
                            {st.detail}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Output Preview */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      Generated Workflow Output:
                    </p>
                    <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4 text-xs font-mono leading-relaxed max-h-64 overflow-y-auto whitespace-pre-wrap text-slate-800 dark:text-slate-200">
                      {currentResult.outputPreview}
                    </div>
                  </div>

                  {/* Generated Post Variants (if applicable) */}
                  {Array.isArray(currentResult.generatedVariants) &&
                    currentResult.generatedVariants.length > 0 && (
                      <div className="space-y-3 pt-2">
                        <div className="flex items-center justify-between">
                          <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                            Extracted Platform Variants ({currentResult.generatedVariants.length}):
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              if (currentResult.generatedVariants) {
                                onQueueGeneratedVariants(currentResult.generatedVariants);
                                setQueuedNotice(
                                  `Successfully queued ${currentResult.generatedVariants.length} post variants to Scheduler!`
                                );
                              }
                            }}
                            className="min-h-[30px] inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white px-3 py-1 text-xs font-semibold transition-colors"
                          >
                            <CalendarCheck className="h-3.5 w-3.5" />
                            <span>Queue All to Scheduler</span>
                          </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {currentResult.generatedVariants.map((v) => (
                            <div
                              key={v.platform}
                              className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1.5 text-xs bg-slate-50/60 dark:bg-slate-900/40"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                                  {v.platform}
                                </span>
                                <span className="font-mono text-[10px] text-slate-500">
                                  {v.bestTime}
                                </span>
                              </div>
                              <p className="font-medium text-slate-800 dark:text-slate-200">
                                {v.headline}
                              </p>
                              <p className="text-slate-600 dark:text-slate-400 line-clamp-3">
                                {v.content}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Catalog / List View */}
      {activeView === 'catalog' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {workflows.map((wf) => {
            const steps = ensurePipelineSteps(wf);
            const isSelected = wf.id === selectedWf?.id;
            return (
              <div
                key={wf.id}
                className={`rounded-xl border p-5 space-y-4 flex flex-col justify-between transition-all ${
                  isSelected
                    ? 'border-indigo-500 bg-white dark:bg-[#0D1424] shadow-md ring-2 ring-indigo-500/20'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424]'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {wf.name}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                        {wf.description}
                      </p>
                    </div>
                    <span
                      className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                        wf.enabled ? 'bg-emerald-500' : 'bg-slate-400'
                      }`}
                    />
                  </div>

                  {/* Step Sequence Pills */}
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[10px] font-mono font-semibold uppercase tracking-wider text-slate-400">
                      Pipeline Sequence ({steps.length} steps):
                    </p>
                    <div className="flex flex-wrap items-center gap-1">
                      {steps.map((st, i) => (
                        <React.Fragment key={st.id}>
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded border font-medium ${getTypeBadgeStyle(
                              st.type
                            )}`}
                          >
                            {st.title}
                          </span>
                          {i < steps.length - 1 && (
                            <ArrowRight className="h-2.5 w-2.5 text-slate-400" />
                          )}
                        </React.Fragment>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] text-slate-400">
                    {wf.lastRunAt ? `Last run ${wf.lastRunAt}` : 'Never run'}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveWorkflowId(wf.id);
                      setActiveView('canvas');
                    }}
                    className="min-h-[30px] inline-flex items-center gap-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1 text-xs font-semibold transition-colors"
                  >
                    <span>Open in Canvas</span>
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Step Inspector Modal */}
      {inspectingStep && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs"
        >
          <div className="max-w-md w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Settings2 className="h-4 w-4 text-indigo-500" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                  Configure Step #{inspectingStep.index + 1}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setInspectingStep(null)}
                className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 dark:text-slate-300">
                  Step Title:
                </label>
                <input
                  type="text"
                  value={inspectingStep.step.title}
                  onChange={(e) => {
                    const updatedStep = { ...inspectingStep.step, title: e.target.value };
                    setInspectingStep({ ...inspectingStep, step: updatedStep });
                    const copy = [...currentPipelineSteps];
                    copy[inspectingStep.index] = updatedStep;
                    updateCurrentPipelineSteps(copy);
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="space-y-1">
                <label className="font-semibold text-slate-700 dark:text-slate-300">
                  Step Subtitle / Description:
                </label>
                <input
                  type="text"
                  value={inspectingStep.step.subtitle}
                  onChange={(e) => {
                    const updatedStep = { ...inspectingStep.step, subtitle: e.target.value };
                    setInspectingStep({ ...inspectingStep, step: updatedStep });
                    const copy = [...currentPipelineSteps];
                    copy[inspectingStep.index] = updatedStep;
                    updateCurrentPipelineSteps(copy);
                  }}
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-3 py-2 text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Threshold Score for gates */}
              {inspectingStep.step.type === 'gate' && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="font-semibold text-slate-700 dark:text-slate-300">
                      Readiness &amp; Safety Threshold:
                    </label>
                    <span className="font-mono text-indigo-600 dark:text-indigo-400 font-bold">
                      {inspectingStep.step.config.thresholdScore || 70}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={40}
                    max={95}
                    value={inspectingStep.step.config.thresholdScore || 70}
                    onChange={(e) => {
                      const score = Number(e.target.value);
                      const updatedStep: WorkflowPipelineStep = {
                        ...inspectingStep.step,
                        config: { ...inspectingStep.step.config, thresholdScore: score },
                      };
                      setInspectingStep({ ...inspectingStep, step: updatedStep });
                      const copy = [...currentPipelineSteps];
                      copy[inspectingStep.index] = updatedStep;
                      updateCurrentPipelineSteps(copy);
                    }}
                    className="w-full accent-indigo-600"
                  />
                </div>
              )}

              {/* Custom instruction */}
              <div className="space-y-1">
                <label className="font-semibold text-slate-700 dark:text-slate-300">
                  Custom Prompt / Pipeline Rule:
                </label>
                <textarea
                  value={inspectingStep.step.config.customInstruction || ''}
                  onChange={(e) => {
                    const updatedStep: WorkflowPipelineStep = {
                      ...inspectingStep.step,
                      config: {
                        ...inspectingStep.step.config,
                        customInstruction: e.target.value,
                      },
                    };
                    setInspectingStep({ ...inspectingStep, step: updatedStep });
                    const copy = [...currentPipelineSteps];
                    copy[inspectingStep.index] = updatedStep;
                    updateCurrentPipelineSteps(copy);
                  }}
                  rows={2}
                  placeholder="Optional prompt guidance for this node..."
                  className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-2 text-slate-900 dark:text-slate-100"
                />
              </div>

              {/* Toggle Enabled */}
              <div className="flex items-center justify-between pt-2">
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  Step Active in Pipeline:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    handleToggleStepEnabled(inspectingStep.index);
                    setInspectingStep({
                      ...inspectingStep,
                      step: {
                        ...inspectingStep.step,
                        enabled: !inspectingStep.step.enabled,
                      },
                    });
                  }}
                  className={`min-h-[28px] px-3 py-1 rounded text-xs font-semibold ${
                    inspectingStep.step.enabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {inspectingStep.step.enabled ? 'Enabled' : 'Bypassed'}
                </button>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setInspectingStep(null)}
                className="min-h-[32px] px-4 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-500 transition-colors"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
