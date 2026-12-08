'use client';

import React, { useState, useEffect, useRef } from 'react';
import Markdown from 'react-markdown';
import {
  Search,
  Sparkles,
  Upload,
  CheckCircle2,
  Loader2,
  Clock,
  ArrowUpRight,
  TrendingUp,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  ExternalLink,
  CalendarClock,
} from 'lucide-react';
import type { SocialPlatform, TrendingTopic } from '@/lib/studio-types';

interface ResearchMatchPanelProps {
  platform: SocialPlatform;
  onJumpToScheduler?: (idea: string) => void;
}

interface ProgressStep {
  type: string;
  label: string;
  detail?: string;
}

interface BrandOpportunity {
  id: string;
  title: string;
  category: string;
  description: string;
  budgetOrReach: string;
  similarity?: number;
}

const BRAND_OPPORTUNITIES: BrandOpportunity[] = [
  {
    id: 'b-1',
    title: 'Lumina Mirrorless Creator Kit',
    category: 'Camera & Studio Gear',
    description:
      'Minimalist desk setup, daylight cinema rig, wireless microphone walkthrough, filmmaker tutorials on YouTube and Reels.',
    budgetOrReach: '$6,500 · YouTube + IG Reels',
  },
  {
    id: 'b-2',
    title: 'Element Botanical Skincare Launch',
    category: 'Beauty & Clean Skincare',
    description:
      'Morning routine GRWM, travertine flatlay photography, clean aesthetic serum unboxing and 30-second TikTok hook.',
    budgetOrReach: '$4,200 · TikTok + Instagram',
  },
  {
    id: 'b-3',
    title: 'Atelier Monochrome Capsule',
    category: 'Fashion & Editorial Lifestyle',
    description:
      'Architectural gallery lookbook, tailored outerwear, street-style carousel photography, fashion week diary.',
    budgetOrReach: '$5,000 · Instagram + X',
  },
  {
    id: 'b-4',
    title: 'FocusFlow Creator OS',
    category: 'Productivity SaaS',
    description:
      'Sponsor pipeline automation, calendar blocking, newsletter growth workflow, B2B LinkedIn and X thread breakdown.',
    budgetOrReach: '$3,800 · LinkedIn + YouTube',
  },
  {
    id: 'b-5',
    title: 'AcousticLab Spatial Headphones',
    category: 'Consumer Audio',
    description:
      'ASMR studio editing session, podcast production desk setup, lossless sound comparison and short-form reel.',
    budgetOrReach: '$4,900 · TikTok + YouTube Shorts',
  },
];

function fileToBase64(file: File): Promise<{ data: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve({
        data: commaIdx >= 0 ? result.slice(commaIdx + 1) : result,
        mimeType: file.type || 'application/octet-stream',
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function ResearchMatchPanel({
  platform,
  onJumpToScheduler,
}: ResearchMatchPanelProps) {
  // Real-Time Platform Trending Topics State
  const [trendNiche, setTrendNiche] = useState(
    'Creator Economy, Tech Gear & Lifestyle'
  );
  const [trends, setTrends] = useState<TrendingTopic[]>([]);
  const [trendSources, setTrendSources] = useState<
    Array<{ uri: string; title: string }>
  >([]);
  const [trendsLoading, setTrendsLoading] = useState(false);
  const [trendsError, setTrendsError] = useState<string | null>(null);
  const [trendsUpdatedAt, setTrendsUpdatedAt] = useState<string | null>(null);

  // Deep Research State
  const [topic, setTopic] = useState(
    `2026 ${platform} algorithm shifts, viral retention hooks, and high-margin brand sponsorship formats`
  );
  const [followUp, setFollowUp] = useState('');
  const [interactionId, setInteractionId] = useState<string | null>(null);
  const [researchStatus, setResearchStatus] = useState<string>('idle');
  const [steps, setSteps] = useState<ProgressStep[]>([]);
  const [report, setReport] = useState<string>('');
  const [reportImages, setReportImages] = useState<string[]>([]);
  const [researchError, setResearchError] = useState<string | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Smart Match State
  const [matchQuery, setMatchQuery] = useState(
    'Minimalist creator desk setup, mirrorless cinema camera, studio lighting and gear review'
  );
  const [matchFile, setMatchFile] = useState<{
    name: string;
    data: string;
    mimeType: string;
  } | null>(null);
  const [matchResults, setMatchResults] =
    useState<BrandOpportunity[]>(BRAND_OPPORTUNITIES);
  const [matching, setMatching] = useState(false);
  const [matchError, setMatchError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    };
  }, []);

  const fetchTrends = async (
    targetPlatform: SocialPlatform,
    nicheText: string,
    signal?: AbortSignal
  ) => {
    setTrendsError(null);
    setTrendsLoading(true);
    try {
      const res = await fetch('/api/ai/trends', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          platform: targetPlatform,
          niche: nicheText,
        }),
        signal,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to track live trends.');
      }
      setTrends(Array.isArray(data.trends) ? data.trends : []);
      setTrendSources(Array.isArray(data.sources) ? data.sources : []);
      setTrendsUpdatedAt(
        new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })
      );
    } catch (err) {
      if ((err as Error).name === 'AbortError') return;
      setTrendsError(
        err instanceof Error ? err.message : 'Unable to fetch live trends.'
      );
    } finally {
      if (!signal?.aborted) {
        setTrendsLoading(false);
      }
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    Promise.resolve().then(() => {
      if (controller.signal.aborted) return;
      fetchTrends(platform, trendNiche, controller.signal);
    });
    return () => {
      controller.abort();
    };
    // Only auto-refresh when selected platform changes; manual button handles niche edits
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [platform]);

  const pollResearch = async (id: string) => {
    try {
      const res = await fetch(`/api/ai/deep-research?id=${encodeURIComponent(id)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Polling failed.');
      }

      setResearchStatus(data.status || 'in_progress');
      if (Array.isArray(data.progressSteps)) {
        setSteps(data.progressSteps);
      }
      if (data.report) {
        setReport(data.report);
      }
      if (Array.isArray(data.images)) {
        setReportImages(data.images);
      }

      if (data.status === 'completed') {
        return;
      }
      if (data.status === 'failed') {
        setResearchError(data.error || 'Deep research task failed.');
        return;
      }

      pollTimerRef.current = setTimeout(() => pollResearch(id), 4500);
    } catch (err) {
      setResearchStatus('failed');
      setResearchError(err instanceof Error ? err.message : 'Polling error');
    }
  };

  const startDeepResearch = async (isFollowUp = false) => {
    const queryText = isFollowUp ? followUp.trim() : topic.trim();
    if (!queryText) return;

    if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    setResearchError(null);
    setResearchStatus('in_progress');
    if (!isFollowUp) {
      setSteps([]);
      setReport('');
      setReportImages([]);
    }

    try {
      const res = await fetch('/api/ai/deep-research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: queryText,
          platform,
          ...(isFollowUp && interactionId
            ? { previousInteractionId: interactionId }
            : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to launch Deep Research.');
      }
      setInteractionId(data.interactionId);
      if (isFollowUp) setFollowUp('');
      pollResearch(data.interactionId);
    } catch (err) {
      setResearchStatus('failed');
      setResearchError(
        err instanceof Error ? err.message : 'Failed to start deep research.'
      );
    }
  };

  const handleUploadMatchMedia = async (
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const encoded = await fileToBase64(file);
    setMatchFile({ name: file.name, ...encoded });
  };

  const handleRunSmartMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setMatchError(null);
    setMatching(true);
    try {
      const res = await fetch('/api/ai/match', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          queryText: matchQuery,
          mediaBase64: matchFile?.data,
          mediaMimeType: matchFile?.mimeType,
          candidates: BRAND_OPPORTUNITIES,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Semantic matching failed.');
      }
      setMatchResults(data.results || []);
    } catch (err) {
      setMatchError(err instanceof Error ? err.message : 'Matching error');
    } finally {
      setMatching(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Real-Time Platform Trending Topics Tracker */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h1 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
                Real-Time {platform} Trending Topics
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live web-grounded trend tracker via{' '}
              <span className="font-mono">gemini-4-hydrogen</span> (Google Search · Free Tier) & calibrated momentum scoring via{' '}
              <span className="font-mono">gemini-decision-1</span>
              {trendsUpdatedAt ? ` · Updated ${trendsUpdatedAt}` : ''}
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchTrends(platform, trendNiche);
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <input
              type="text"
              aria-label="Trend niche filter"
              value={trendNiche}
              onChange={(e) => setTrendNiche(e.target.value)}
              placeholder="Niche focus (e.g. Tech, Beauty, Fitness)"
              className="w-full sm:w-64 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
            <button
              type="submit"
              disabled={trendsLoading}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {trendsLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>
                {trendsLoading ? 'Tracking Live...' : `Track ${platform} Trends`}
              </span>
            </button>
          </form>
        </div>

        {trendsError && (
          <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-400">
            {trendsError}
          </div>
        )}

        {trendsLoading && trends.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Searching live web signals and scoring {platform} trend velocity...
          </div>
        ) : trends.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Click &ldquo;Track {platform} Trends&rdquo; to scan live trending topics.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {trends.map((trend) => (
              <article
                key={trend.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/75 p-4 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                      {trend.title}
                    </h3>
                    <span className="font-mono text-xs font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums shrink-0">
                      Score {trend.velocityScore}/100 · {trend.velocityLabel}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {trend.category}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{trend.recommendedFormat}</span>
                    <span aria-hidden="true">·</span>
                    <span>Angle: {trend.contentAngle}</span>
                    <span aria-hidden="true">·</span>
                    {trend.sponsorSafe ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>Sponsor Safe ({trend.safetyConfidence}%)</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300">
                        <AlertTriangle className="h-3.5 w-3.5" />
                        <span>Review Context ({trend.safetyConfidence}%)</span>
                      </span>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300">
                    {trend.summary}
                  </p>

                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs text-slate-700 dark:text-slate-300">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      3s Hook:{' '}
                    </span>
                    {trend.suggestedHook}
                  </div>

                  {trend.hashtags.length > 0 && (
                    <p className="text-xs font-mono text-indigo-700 dark:text-indigo-300">
                      {trend.hashtags.join(' ')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/80 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() =>
                      setTopic(
                        `Analyze the "${trend.title}" trend on ${platform} (${trend.category}). Recommended format: ${trend.recommendedFormat}. Build a high-retention execution plan and sponsor integration angle.`
                      )
                    }
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
                  >
                    <span>Load into Deep Research</span>
                    <ArrowUpRight className="h-3 w-3" />
                  </button>

                  {onJumpToScheduler && (
                    <button
                      type="button"
                      onClick={() =>
                        onJumpToScheduler(
                          `${trend.title}: ${trend.summary}\n\nOpening Hook: ${trend.suggestedHook}\nFormat: ${trend.recommendedFormat}`
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    >
                      <CalendarClock className="h-3 w-3" />
                      <span>Adapt in Scheduler</span>
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {trendSources.length > 0 && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800/70 space-y-1.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Live Web Trend Sources ({trendSources.length})
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5">
              {trendSources.slice(0, 6).map((src, i) => (
                <a
                  key={`${src.uri}-${i}`}
                  href={src.uri}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-xs text-indigo-600 dark:text-indigo-400 hover:underline max-w-[260px] truncate"
                >
                  <ExternalLink className="h-3 w-3 shrink-0" />
                  <span className="truncate">{src.title}</span>
                </a>
              ))}
            </div>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Autonomous Deep Research Agent */}
      <section className="xl:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Autonomous Deep Research
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Multi-step web research, competitor audits, and cited creator intelligence
            </p>
          </div>
          <span className="text-xs font-mono text-slate-500 dark:text-slate-400">
            deep-research-preview-04-2026 (Paid Key)
          </span>
        </div>

        <div className="space-y-3">
          <textarea
            rows={3}
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="Enter a niche, competitor handle, or trend question to research autonomously..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
          />
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {researchStatus === 'in_progress'
                ? 'Agent is browsing sources and synthesizing findings...'
                : researchStatus === 'completed'
                ? 'Research completed'
                : 'Ready to launch autonomous background research'}
            </span>
            <button
              type="button"
              onClick={() => startDeepResearch(false)}
              disabled={researchStatus === 'in_progress' || !topic.trim()}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {researchStatus === 'in_progress' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Search className="h-3.5 w-3.5" />
              )}
              <span>
                {researchStatus === 'in_progress'
                  ? 'Researching...'
                  : 'Run Deep Research'}
              </span>
            </button>
          </div>
        </div>

        {researchError && (
          <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-400">
            {researchError}
          </div>
        )}

        {/* Live Proof-of-Work Progress */}
        {steps.length > 0 && (
          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-4 space-y-2.5">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Live Research Activity ({steps.length} steps)
            </p>
            <div className="max-h-44 overflow-y-auto space-y-2">
              {steps.map((s, idx) => (
                <div
                  key={`${s.type}-${idx}`}
                  className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-400"
                >
                  {researchStatus === 'completed' ? (
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 mt-0.5 shrink-0" />
                  ) : (
                    <Clock className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 mt-0.5 shrink-0" />
                  )}
                  <div>
                    <span className="font-medium text-slate-800 dark:text-slate-200">{s.label}: </span>
                    <span className="text-slate-600 dark:text-slate-400">{s.detail}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Final Cited Markdown Report */}
        {report && (
          <div className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
            <div className="prose prose-sm prose-slate dark:prose-invert max-w-none">
              <Markdown>{report}</Markdown>
            </div>

            {reportImages.length > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {reportImages.map((src, idx) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={idx}
                    src={src}
                    alt={`Research visualization ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 object-contain bg-white dark:bg-[#0D1424]"
                  />
                ))}
              </div>
            )}

            {researchStatus === 'completed' && interactionId && (
              <div className="flex items-center gap-2 pt-2">
                <input
                  type="text"
                  value={followUp}
                  onChange={(e) => setFollowUp(e.target.value)}
                  placeholder="Ask a follow-up question to expand any section..."
                  className="flex-1 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => startDeepResearch(true)}
                  disabled={!followUp.trim()}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  Follow Up
                </button>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Multimodal Semantic Search & Brand Match */}
      <section className="xl:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
            Smart Brand & Campaign Match
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Multimodal similarity ranking via{' '}
            <span className="font-mono">gemini-embedding-2</span> (Free Tier)
          </p>
        </div>

        <form onSubmit={handleRunSmartMatch} className="space-y-3">
          <textarea
            rows={3}
            value={matchQuery}
            onChange={(e) => setMatchQuery(e.target.value)}
            placeholder="Describe your video concept, aesthetic, or sponsor pitch..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 cursor-pointer transition-colors">
              <Upload className="h-3.5 w-3.5" />
              <span className="truncate max-w-[180px]">
                {matchFile ? matchFile.name : 'Attach Image or Audio'}
              </span>
              <input
                type="file"
                accept="image/*,audio/*"
                onChange={handleUploadMatchMedia}
                className="sr-only"
              />
            </label>

            <button
              type="submit"
              disabled={matching}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              {matching ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>{matching ? 'Ranking...' : 'Rank Matches'}</span>
            </button>
          </div>
        </form>

        {matchError && (
          <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-400">
            {matchError}
          </div>
        )}

        <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
          {matchResults.map((item) => (
            <div key={item.id} className="py-3.5 space-y-1.5">
              <div className="flex items-start justify-between gap-3">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {item.title}
                </h3>
                {typeof item.similarity === 'number' && (
                  <span className="font-mono text-xs font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums shrink-0">
                    {(item.similarity * 100).toFixed(1)}% match
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span>{item.category}</span>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">{item.budgetOrReach}</span>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                {item.description}
              </p>
              <button
                type="button"
                onClick={() =>
                  setTopic(
                    `Build a sponsor pitch and 3-part social campaign strategy for ${item.title} (${item.category}) on ${platform}.`
                  )
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline pt-1"
              >
                <span>Research this brand niche</span>
                <ArrowUpRight className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      </section>
      </div>
    </div>
  );
}
