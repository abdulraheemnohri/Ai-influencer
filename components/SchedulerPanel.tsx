'use client';

import React, { useState } from 'react';
import {
  CalendarClock,
  Sparkles,
  Loader2,
  Plus,
  Trash2,
  Copy,
  Check,
  Download,
  Link2,
  Layers,
  CalendarPlus,
  Hash,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  PLATFORMS,
  PLATFORM_SPECS,
  type AdaptedPostVariant,
  type HashtagSuggestion,
  type ScheduledPost,
  type ScheduledPostDecision,
  type SocialPlatform,
} from '@/lib/studio-types';

interface SchedulerPanelProps {
  platform: SocialPlatform;
  scheduledPosts: ScheduledPost[];
  onUpdateScheduledPosts: (next: ScheduledPost[]) => void;
  brandVoice: string;
  initialIdea?: string;
  onJumpToWorkspace?: () => void;
}

export default function SchedulerPanel({
  platform,
  scheduledPosts,
  onUpdateScheduledPosts,
  brandVoice,
  initialIdea,
  onJumpToWorkspace,
}: SchedulerPanelProps) {
  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatform[]>([
    'Instagram',
    'X',
    'LinkedIn',
  ]);
  const [coreIdea, setCoreIdea] = useState(
    initialIdea ||
      'We cut our creator filming setup down to 1 mirrorless camera, 1 wireless lav mic, and a north-facing window—raising watch-through rate by 31% while spending $0 on studio rent.'
  );
  const [referenceUrl, setReferenceUrl] = useState('');
  const [defaultDateTime, setDefaultDateTime] = useState('2026-12-12T10:00');
  const [variants, setVariants] = useState<AdaptedPostVariant[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [queueFilter, setQueueFilter] = useState<'All' | SocialPlatform>('All');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);
  const [hashtagLoadingId, setHashtagLoadingId] = useState<string | null>(null);
  const [bulkHashtagLoading, setBulkHashtagLoading] = useState(false);
  const [hashtagError, setHashtagError] = useState<string | null>(null);

  const togglePlatform = (p: SocialPlatform) => {
    setSelectedPlatforms((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  const handleAdaptContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coreIdea.trim() || selectedPlatforms.length === 0 || loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/ai/adapt-schedule', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coreIdea,
          platforms: selectedPlatforms,
          brandVoice,
          referenceUrl: referenceUrl.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to adapt multi-platform schedule.');
      }
      setVariants(Array.isArray(data.variants) ? data.variants : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Adaptation error.');
    } finally {
      setLoading(false);
    }
  };

  const updateVariant = (
    idx: number,
    patch: Partial<AdaptedPostVariant>
  ) => {
    setVariants((prev) =>
      prev.map((v, i) => (i === idx ? { ...v, ...patch } : v))
    );
  };

  const updateThreadPart = (
    variantIdx: number,
    partIdx: number,
    nextValue: string
  ) => {
    setVariants((prev) =>
      prev.map((v, i) => {
        if (i !== variantIdx) return v;
        const nextParts = [...(v.threadParts || [])];
        nextParts[partIdx] = nextValue;
        return {
          ...v,
          threadParts: nextParts,
          content: nextParts.join('\n\n'),
        };
      })
    );
  };

  const addVariantToSchedule = (variant: AdaptedPostVariant) => {
    const newPost: ScheduledPost = {
      id: `sched-${crypto.randomUUID().slice(0, 8)}`,
      platform: variant.platform,
      title: variant.headline || `${variant.platform} Campaign Post`,
      content: variant.content,
      threadParts:
        variant.threadParts && variant.threadParts.length > 0
          ? variant.threadParts
          : undefined,
      hashtags: variant.hashtags || [],
      mediaSpec:
        variant.mediaSpec ||
        PLATFORM_SPECS[variant.platform]?.mediaFormat ||
        'Standard Media',
      scheduledAt: defaultDateTime,
      status: 'Queued',
    };
    onUpdateScheduledPosts([newPost, ...scheduledPosts]);
    setAddedFeedback(`${variant.platform} queued`);
    setTimeout(() => setAddedFeedback(null), 2000);
  };

  const addAllVariantsToSchedule = () => {
    if (variants.length === 0) return;
    const batch: ScheduledPost[] = variants.map((variant) => ({
      id: `sched-${crypto.randomUUID().slice(0, 8)}`,
      platform: variant.platform,
      title: variant.headline || `${variant.platform} Campaign Post`,
      content: variant.content,
      threadParts:
        variant.threadParts && variant.threadParts.length > 0
          ? variant.threadParts
          : undefined,
      hashtags: variant.hashtags || [],
      mediaSpec:
        variant.mediaSpec ||
        PLATFORM_SPECS[variant.platform]?.mediaFormat ||
        'Standard Media',
      scheduledAt: defaultDateTime,
      status: 'Queued',
    }));
    onUpdateScheduledPosts([...batch, ...scheduledPosts]);
    setAddedFeedback(`${batch.length} posts added to schedule`);
    setTimeout(() => setAddedFeedback(null), 2200);
  };

  const handleCopyText = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const fetchHashtagsForPost = async (post: ScheduledPost): Promise<{
    suggestions: HashtagSuggestion[];
    recommendedHashtags: string[];
    decisionCheck: ScheduledPostDecision;
  }> => {
    const res = await fetch('/api/ai/suggest-hashtags', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        platform: post.platform,
        title: post.title,
        content: post.content,
        brandVoice,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || `Hashtag suggestion failed for ${post.title}`);
    }
    return {
      suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
      recommendedHashtags: Array.isArray(data.recommendedHashtags)
        ? data.recommendedHashtags
        : [],
      decisionCheck: data.decisionCheck as ScheduledPostDecision,
    };
  };

  const handleSuggestHashtags = async (post: ScheduledPost) => {
    if (hashtagLoadingId || bulkHashtagLoading) return;
    setHashtagError(null);
    setHashtagLoadingId(post.id);
    try {
      const result = await fetchHashtagsForPost(post);
      onUpdateScheduledPosts(
        scheduledPosts.map((item) =>
          item.id === post.id
            ? {
                ...item,
                hashtags:
                  result.recommendedHashtags.length > 0
                    ? result.recommendedHashtags
                    : item.hashtags,
                suggestedHashtags: result.suggestions,
                decisionCheck: result.decisionCheck,
              }
            : item
        )
      );
    } catch (err) {
      setHashtagError(
        err instanceof Error ? err.message : 'Failed to suggest hashtags.'
      );
    } finally {
      setHashtagLoadingId(null);
    }
  };

  const handleBulkSuggestHashtags = async () => {
    if (visibleQueue.length === 0 || bulkHashtagLoading) return;
    setHashtagError(null);
    setBulkHashtagLoading(true);
    try {
      const updates = new Map<
        string,
        {
          suggestions: HashtagSuggestion[];
          recommendedHashtags: string[];
          decisionCheck: ScheduledPostDecision;
        }
      >();

      await Promise.all(
        visibleQueue.map(async (post) => {
          const res = await fetchHashtagsForPost(post);
          updates.set(post.id, res);
        })
      );

      onUpdateScheduledPosts(
        scheduledPosts.map((item) => {
          const res = updates.get(item.id);
          if (!res) return item;
          return {
            ...item,
            hashtags:
              res.recommendedHashtags.length > 0
                ? res.recommendedHashtags
                : item.hashtags,
            suggestedHashtags: res.suggestions,
            decisionCheck: res.decisionCheck,
          };
        })
      );
    } catch (err) {
      setHashtagError(
        err instanceof Error ? err.message : 'Bulk hashtag suggestion failed.'
      );
    } finally {
      setBulkHashtagLoading(false);
    }
  };

  const handleTogglePostHashtag = (postId: string, tag: string) => {
    onUpdateScheduledPosts(
      scheduledPosts.map((item) => {
        if (item.id !== postId) return item;
        const exists = item.hashtags.includes(tag);
        return {
          ...item,
          hashtags: exists
            ? item.hashtags.filter((t) => t !== tag)
            : [...item.hashtags, tag],
        };
      })
    );
  };

  const handleExportCsv = () => {
    const escapeCsv = (val: string) =>
      `"${String(val || '').replace(/"/g, '""')}"`;
    const headers = [
      'Platform',
      'Scheduled At',
      'Status',
      'Title',
      'Content',
      'Hashtags',
      'Media Requirements',
    ];
    const rows = scheduledPosts.map((p) =>
      [
        escapeCsv(p.platform),
        escapeCsv(p.scheduledAt),
        escapeCsv(p.status),
        escapeCsv(p.title),
        escapeCsv(p.content),
        escapeCsv((p.hashtags || []).join(' ')),
        escapeCsv(p.mediaSpec),
      ].join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pulsecraft-multi-platform-schedule.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const visibleQueue =
    queueFilter === 'All'
      ? scheduledPosts
      : scheduledPosts.filter((p) => p.platform === queueFilter);

  return (
    <div className="space-y-8">
      {/* Multi-Platform Adaptation Engine */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
              Multi-Platform Scheduler & Content Adapter
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adapt one core campaign brief into platform-native copy, character limits, tone, thread splits, and media specs across all 10 social platforms using free Gemini 4 Hydrogen.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSelectedPlatforms(['Instagram', 'X', 'LinkedIn'])
              }
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 whitespace-nowrap"
            >
              IG + X + LinkedIn
            </button>
            <button
              type="button"
              onClick={() =>
                setSelectedPlatforms(['Instagram', 'TikTok', 'YouTube', 'Snapchat'])
              }
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 whitespace-nowrap"
            >
              Short-Form Video
            </button>
            <button
              type="button"
              onClick={() => setSelectedPlatforms([...PLATFORMS])}
              className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 whitespace-nowrap"
            >
              All 10 Platforms
            </button>
          </div>
        </div>

        {/* All 10 Platform Toggles */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              Target Platforms ({selectedPlatforms.length} selected)
            </span>
            <span>Active Studio Focus: {platform}</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {PLATFORMS.map((p) => {
              const active = selectedPlatforms.includes(p);
              const spec = PLATFORM_SPECS[p];
              return (
                <button
                  key={p}
                  type="button"
                  onClick={() => togglePlatform(p)}
                  className={`text-left rounded-lg border px-3 py-2 transition-colors ${
                    active
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-900'
                      : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                  }`}
                >
                  <div className="text-xs font-semibold">{p}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    {spec.mediaRatio}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <form onSubmit={handleAdaptContent} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="core-idea-input"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Core Campaign Idea, Product Hook, or Draft
            </label>
            <textarea
              id="core-idea-input"
              rows={3}
              value={coreIdea}
              onChange={(e) => setCoreIdea(e.target.value)}
              placeholder="Paste your core story, product launch notes, or script..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-6 space-y-1.5">
              <label
                htmlFor="reference-url-input"
                className="flex items-center gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                <Link2 className="h-3.5 w-3.5" />
                <span>Optional Reference URL (Free Gemini URL Context)</span>
              </label>
              <input
                id="reference-url-input"
                type="url"
                value={referenceUrl}
                onChange={(e) => setReferenceUrl(e.target.value)}
                placeholder="https://example.com/product-or-article"
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
              />
            </div>

            <div className="md:col-span-3 space-y-1.5">
              <label
                htmlFor="default-schedule-dt"
                className="block text-xs font-medium text-slate-600 dark:text-slate-400"
              >
                Target Schedule Slot
              </label>
              <input
                id="default-schedule-dt"
                type="datetime-local"
                value={defaultDateTime}
                onChange={(e) => setDefaultDateTime(e.target.value)}
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 tabular-nums"
              />
            </div>

            <div className="md:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={
                  loading || !coreIdea.trim() || selectedPlatforms.length === 0
                }
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>
                  {loading
                    ? 'Adapting...'
                    : `Adapt (${selectedPlatforms.length}) Platforms`}
                </span>
              </button>
            </div>
          </div>
        </form>

        {error && (
          <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-400">
            {error}
          </div>
        )}
      </section>

      {/* Adapted Platform Variants Workspace */}
      {variants.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Platform-Adapted Drafts ({variants.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Fine-tune lengths, X thread parts, and hashtags before queuing
              </p>
            </div>

            <div className="flex items-center gap-3">
              {addedFeedback && (
                <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  {addedFeedback}
                </span>
              )}
              <button
                type="button"
                onClick={addAllVariantsToSchedule}
                className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-indigo-500 transition-colors whitespace-nowrap"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>Queue All ({variants.length})</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {variants.map((variant, idx) => {
              const spec = PLATFORM_SPECS[variant.platform];
              const isXThread =
                variant.platform === 'X' &&
                Array.isArray(variant.threadParts) &&
                variant.threadParts.length > 0;
              const maxAllowed = spec?.maxChars ?? 2200;
              const currentLen = variant.content.length;

              return (
                <article
                  key={`${variant.platform}-${idx}`}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {variant.platform} · {variant.headline}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {variant.mediaSpec} · Best: {variant.bestTime}
                      </p>
                    </div>

                    {!isXThread && (
                      <span
                        className={`text-xs font-mono tabular-nums ${
                          currentLen > maxAllowed
                            ? 'text-red-600 dark:text-red-400 font-semibold'
                            : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        {currentLen} / {maxAllowed}
                      </span>
                    )}
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    <span className="font-medium text-slate-800 dark:text-slate-200">Tone:</span>{' '}
                    {variant.toneSummary}
                  </p>

                  {isXThread ? (
                    <div className="space-y-2.5">
                      {variant.threadParts!.map((part, partIdx) => (
                        <div
                          key={partIdx}
                          className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-3 space-y-1.5"
                        >
                          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            <span className="font-medium text-slate-700 dark:text-slate-300">
                              Tweet {partIdx + 1} of {variant.threadParts!.length}
                            </span>
                            <span
                              className={`font-mono ${
                                part.length > 280
                                  ? 'text-red-600 dark:text-red-400 font-semibold'
                                  : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {part.length} / 280
                            </span>
                          </div>
                          <textarea
                            rows={2}
                            value={part}
                            onChange={(e) =>
                              updateThreadPart(idx, partIdx, e.target.value)
                            }
                            className="w-full rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  ) : (
                    <textarea
                      rows={5}
                      value={variant.content}
                      onChange={(e) =>
                        updateVariant(idx, { content: e.target.value })
                      }
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2.5 text-xs leading-relaxed text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
                    />
                  )}

                  {variant.hashtags && variant.hashtags.length > 0 && (
                    <p className="text-xs font-mono text-indigo-700 dark:text-indigo-300">
                      {variant.hashtags.join(' ')}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/70">
                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          `var-${idx}`,
                          `${variant.content}${
                            variant.hashtags.length > 0
                              ? `\n\n${variant.hashtags.join(' ')}`
                              : ''
                          }`
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80"
                    >
                      {copiedKey === `var-${idx}` ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedKey === `var-${idx}` ? 'Copied' : 'Copy Post'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => addVariantToSchedule(variant)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 transition-colors"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add to Schedule</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Scheduled Multi-Platform Queue */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Scheduled Multi-Platform Queue ({visibleQueue.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Stored locally free of charge · Export CSV for Google Sheets or sync shoots via Workspace Ops
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={visibleQueue.length === 0 || bulkHashtagLoading}
              onClick={handleBulkSuggestHashtags}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {bulkHashtagLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Hash className="h-3.5 w-3.5" />
              )}
              <span>
                {bulkHashtagLoading
                  ? 'Scoring & Tagging...'
                  : 'AI Suggest Hashtags (All)'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV (Sheets Ready)</span>
            </button>

            {onJumpToWorkspace && (
              <button
                type="button"
                onClick={onJumpToWorkspace}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 whitespace-nowrap"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                <span>Sync Google Calendar</span>
              </button>
            )}
          </div>
        </div>

        {hashtagError && (
          <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-400">
            {hashtagError}
          </div>
        )}

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 overflow-x-auto">
          {(['All', ...PLATFORMS] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setQueueFilter(p)}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                queueFilter === p
                  ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
          {visibleQueue.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No scheduled posts for {queueFilter}. Adapt an idea above to queue platform-specific posts.
            </div>
          ) : (
            visibleQueue.map((post) => (
              <div key={post.id} className="py-4 space-y-2.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {post.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {post.platform}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5" />
                        <span>{post.scheduledAt.replace('T', ' ')}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{post.mediaSpec}</span>
                      {post.threadParts && post.threadParts.length > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{post.threadParts.length}-part thread</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={
                        hashtagLoadingId === post.id || bulkHashtagLoading
                      }
                      onClick={() => handleSuggestHashtags(post)}
                      className="inline-flex items-center gap-1 rounded-md border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50 dark:bg-indigo-500/15 px-2.5 py-1 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 disabled:opacity-50 transition-colors whitespace-nowrap"
                    >
                      {hashtagLoadingId === post.id ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Hash className="h-3 w-3" />
                      )}
                      <span>
                        {hashtagLoadingId === post.id
                          ? 'Suggesting...'
                          : 'Suggest Hashtags'}
                      </span>
                    </button>

                    <select
                      aria-label={`Schedule status for ${post.title}`}
                      value={post.status}
                      onChange={(e) =>
                        onUpdateScheduledPosts(
                          scheduledPosts.map((item) =>
                            item.id === post.id
                              ? {
                                  ...item,
                                  status: e.target
                                    .value as ScheduledPost['status'],
                                }
                              : item
                          )
                        )
                      }
                      className="rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                      <option value="Queued">Queued</option>
                      <option value="Ready">Ready</option>
                      <option value="Published">Published</option>
                    </select>

                    <button
                      type="button"
                      onClick={() =>
                        handleCopyText(
                          post.id,
                          `${post.content}${
                            post.hashtags && post.hashtags.length > 0
                              ? `\n\n${post.hashtags.join(' ')}`
                              : ''
                          }`
                        )
                      }
                      className="rounded-md border border-slate-200 dark:border-slate-800 p-1.5 text-slate-500 dark:text-slate-400 hover:text-indigo-600 transition-colors"
                      aria-label={`Copy ${post.title}`}
                    >
                      {copiedKey === post.id ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        onUpdateScheduledPosts(
                          scheduledPosts.filter((item) => item.id !== post.id)
                        )
                      }
                      className="rounded-md border border-slate-200 dark:border-slate-800 p-1.5 text-slate-400 hover:text-red-600 transition-colors"
                      aria-label={`Delete ${post.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line line-clamp-3">
                  {post.content}
                </p>

                {post.decisionCheck && (
                  <div className="flex flex-wrap items-center gap-2 text-xs tabular-nums text-slate-600 dark:text-slate-400">
                    {post.decisionCheck.ready ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>
                          Publish Ready ({post.decisionCheck.readyProb}%)
                        </span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300">
                        <AlertCircle className="h-3.5 w-3.5" />
                        <span>
                          Needs Polish ({post.decisionCheck.readyProb}%)
                        </span>
                      </span>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>
                      Tag Fit {post.decisionCheck.tagFitScore}/100
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      CTA: {post.decisionCheck.ctaChoice.replace(/_/g, ' ')}
                    </span>
                  </div>
                )}

                {post.hashtags && post.hashtags.length > 0 && (
                  <p className="text-xs font-mono text-indigo-700 dark:text-indigo-300">
                    {post.hashtags.join(' ')}
                  </p>
                )}

                {post.suggestedHashtags && post.suggestedHashtags.length > 0 && (
                  <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-3 space-y-2">
                    <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      AI Hashtag Suggestions (click to toggle on post):
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {post.suggestedHashtags.map((sug) => {
                        const selected = post.hashtags.includes(sug.tag);
                        return (
                          <button
                            key={sug.tag}
                            type="button"
                            title={`${sug.category}: ${sug.rationale}`}
                            onClick={() =>
                              handleTogglePostHashtag(post.id, sug.tag)
                            }
                            className={`rounded-md border px-2 py-1 text-xs font-mono transition-colors ${
                              selected
                                ? 'border-indigo-600 bg-indigo-600 text-white'
                                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] text-slate-700 dark:text-slate-300 hover:border-indigo-300'
                            }`}
                          >
                            {sug.tag} · {sug.category}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
