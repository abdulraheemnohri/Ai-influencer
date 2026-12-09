'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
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
  AlertTriangle,
  ArrowRight,
  Play,
  Send,
  Clock,
  TrendingUp,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react';
import {
  autoStaggerScheduleConflicts,
  detectScheduleCollisions,
  scoreSlotTraffic,
} from '@/lib/schedule-engine';
import {
  PLATFORMS,
  PLATFORM_SPECS,
  type AdaptedPostVariant,
  type HashtagSuggestion,
  type PlatformAuthRecord,
  type ProjectControlConfig,
  type PublishLogEntry,
  type ScheduledPost,
  type ScheduledPostDecision,
  type ScheduleOptimizationResult,
  type SchedulerCadence,
  type SocialPlatform,
} from '@/lib/studio-types';

interface SchedulerPanelProps {
  platform: SocialPlatform;
  scheduledPosts: ScheduledPost[];
  onUpdateScheduledPosts: (next: ScheduledPost[]) => void;
  brandVoice: string;
  initialIdea?: string;
  platformAuths?: PlatformAuthRecord[];
  adminToken: string;
  onAdminTokenChange: (value: string) => void;
  projectConfig?: ProjectControlConfig;
  onJumpToWorkspace?: () => void;
  onJumpToAuth?: () => void;
}

const TIMEZONES = [
  { id: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { id: 'America/New_York', label: 'Eastern Time (ET)' },
  { id: 'Europe/London', label: 'London (GMT/BST)' },
  { id: 'Asia/Dubai', label: 'Dubai (GST)' },
  { id: 'Asia/Karachi', label: 'Pakistan (PKT)' },
  { id: 'Asia/Tokyo', label: 'Tokyo (JST)' },
  { id: 'UTC', label: 'UTC' },
];

export default function SchedulerPanel({
  platform,
  scheduledPosts,
  onUpdateScheduledPosts,
  brandVoice,
  initialIdea,
  platformAuths,
  adminToken,
  onAdminTokenChange,
  projectConfig,
  onJumpToWorkspace,
  onJumpToAuth,
}: SchedulerPanelProps) {
  const adminAuthHeaders = useMemo<Record<string, string>>(() => {
    const headers: Record<string, string> = {};
    if (adminToken) headers.Authorization = `Bearer ${adminToken}`;
    return headers;
  }, [adminToken]);
  const [selectedPlatforms, setSelectedPlatforms] = useState<SocialPlatform[]>([
    'X',
    'Instagram',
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
  const [statusFilter, setStatusFilter] = useState<
    'All' | ScheduledPost['status']
  >('All');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [addedFeedback, setAddedFeedback] = useState<string | null>(null);
  const [hashtagLoadingId, setHashtagLoadingId] = useState<string | null>(null);
  const [bulkHashtagLoading, setBulkHashtagLoading] = useState(false);
  const [hashtagError, setHashtagError] = useState<string | null>(null);

  // Peak Traffic Schedule Optimizer & Readiness Audit state
  const [timezone, setTimezone] = useState(
    projectConfig?.timezone || 'America/Los_Angeles'
  );
  const [cadence, setCadence] = useState<SchedulerCadence>(
    projectConfig?.cadence || 'balanced'
  );
  const [optimization, setOptimization] =
    useState<ScheduleOptimizationResult | null>(null);
  const [optLoading, setOptLoading] = useState(false);
  const [optError, setOptError] = useState<string | null>(null);

  // Queue Publishing Engine state
  const [publishingMode, setPublishingMode] = useState<
    'live' | 'manual' | null
  >(null);
  const [publishLogs, setPublishLogs] = useState<PublishLogEntry[]>([]);
  const [publishNotice, setPublishNotice] = useState<string | null>(null);
  const [browserBusyPlatform, setBrowserBusyPlatform] = useState<SocialPlatform | null>(null);
  const [browserStatus, setBrowserStatus] = useState('checking');
  const [notificationPermission, setNotificationPermission] = useState('default');
  const updateScheduledPostsRef = useRef(onUpdateScheduledPosts);

  // Quick Custom Post Composer
  const [showCustomForm, setShowCustomForm] = useState(false);
  const [customPlatform, setCustomPlatform] = useState<SocialPlatform>(platform);
  const [customTitle, setCustomTitle] = useState('');
  const [customContent, setCustomContent] = useState('');
  const [customHashtags, setCustomHashtags] = useState('#CreatorWorkflow');
  const [customDateTime, setCustomDateTime] = useState('2026-12-12T10:00');

  useEffect(() => {
    updateScheduledPostsRef.current = onUpdateScheduledPosts;
  }, [onUpdateScheduledPosts, adminAuthHeaders]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    let active = true;
    const checkDuePosts = async () => {
      try {
        const response = await fetch('/api/scheduler/notifications', { method: 'POST', cache: 'no-store', headers: adminAuthHeaders });
        const data = await response.json();
        if (!response.ok || !active) return;
        if (Array.isArray(data.posts)) updateScheduledPostsRef.current(data.posts);
        if (data.dueCount > 0) {
          setPublishNotice(`${data.dueCount} scheduled post(s) are ready for manual publishing.`);
          if ('Notification' in window && Notification.permission === 'granted') {
            new Notification('PulseCraft: posts ready', {
              body: `${data.dueCount} scheduled post(s) are waiting for your review.`,
              tag: 'pulsecraft-due-posts',
            });
          }
        }
      } catch {
        // Polling is best-effort; the queue remains usable when offline.
      }
    };
    const checkBrowser = async () => {
      try {
        const response = await fetch('/api/scheduler/browser', { cache: 'no-store', headers: adminAuthHeaders });
        const data = await response.json();
        if (active) setBrowserStatus(data.status || 'unavailable');
      } catch {
        if (active) setBrowserStatus('unavailable');
      }
    };
    void checkDuePosts();
    void checkBrowser();
    const interval = window.setInterval(checkDuePosts, 60_000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [onUpdateScheduledPosts, adminAuthHeaders]);

  const requestNotificationPermission = async () => {
    if (!('Notification' in window)) {
      setPublishNotice('This browser does not support desktop notifications.');
      return;
    }
    const permission = await Notification.requestPermission();
    setNotificationPermission(permission);
    setPublishNotice(permission === 'granted'
      ? 'Desktop notifications enabled.'
      : 'Desktop notifications were not enabled. In-app reminders will remain available.');
  };

  const togglePlatform = (p: SocialPlatform) => {
    setSelectedPlatforms((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  const syncQueueToServer = async (nextPosts: ScheduledPost[]) => {
    try {
      await fetch('/api/scheduler/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...adminAuthHeaders },
        body: JSON.stringify({ action: 'sync', posts: nextPosts }),
      });
    } catch {
      // client state & localStorage remain authoritative if offline
    }
  };

  const applyQueueUpdate = (nextPosts: ScheduledPost[]) => {
    onUpdateScheduledPosts(nextPosts);
    void syncQueueToServer(nextPosts);
  };

  const handleAdaptContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!coreIdea.trim() || selectedPlatforms.length === 0 || loading) return;
    setError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/ai/repurpose', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coreMessage: coreIdea,
          platforms: selectedPlatforms,
          brandVoice,
          referenceUrl: referenceUrl.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(
          data.error || 'Failed to generate platform-specific variations.'
        );
      }
      setVariants(Array.isArray(data.variants) ? data.variants : []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Repurposing error.');
    } finally {
      setLoading(false);
    }
  };

  const handleRunOptimization = async () => {
    if (optLoading) return;
    setOptError(null);
    setOptLoading(true);
    try {
      const res = await fetch('/api/scheduler/optimize', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...adminAuthHeaders },
        body: JSON.stringify({
          posts: scheduledPosts,
          platformAuths,
          timezone,
          cadence,
          startDate: defaultDateTime.slice(0, 10) || '2026-12-09',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.optimization) {
        throw new Error(data.error || 'Peak schedule optimization failed.');
      }
      setOptimization(data.optimization as ScheduleOptimizationResult);
    } catch (err) {
      setOptError(
        err instanceof Error ? err.message : 'Unable to run schedule optimizer.'
      );
    } finally {
      setOptLoading(false);
    }
  };

  const handleApplyOptimalTimes = () => {
    if (!optimization) return;
    const mapById = new Map(optimization.items.map((item) => [item.postId, item]));
    const updated = scheduledPosts.map((post) => {
      const optItem = mapById.get(post.id);
      if (!optItem || post.status === 'Published') return post;
      return {
        ...post,
        scheduledAt: optItem.optimizedScheduledAt,
        optimalScore: optItem.optimalTrafficScore,
      };
    });
    applyQueueUpdate(updated);
    setAddedFeedback('Applied peak-traffic windows to queue');
    setTimeout(() => setAddedFeedback(null), 2400);
  };

  const handlePromoteQueuedToReady = () => {
    const updated = scheduledPosts.map((post) =>
      post.status === 'Queued' ? { ...post, status: 'Ready' as const } : post
    );
    applyQueueUpdate(updated);
    setAddedFeedback('Promoted all Queued posts to Ready');
    setTimeout(() => setAddedFeedback(null), 2200);
  };

  const handleCreateCustomPost = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim() || !customContent.trim()) return;
    const spec = PLATFORM_SPECS[customPlatform];
    const parsedTags = customHashtags
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t : `#${t}`));
    const slot = customDateTime || defaultDateTime;
    const newPost: ScheduledPost = {
      id: `sched-${crypto.randomUUID().slice(0, 8)}`,
      platform: customPlatform,
      title: customTitle.trim(),
      content: customContent.trim(),
      hashtags: parsedTags,
      mediaSpec: spec?.mediaFormat || 'Standard Media',
      scheduledAt: slot,
      optimalScore: scoreSlotTraffic(customPlatform, slot),
      status: 'Queued',
    };
    applyQueueUpdate([newPost, ...scheduledPosts]);
    setCustomTitle('');
    setCustomContent('');
    setShowCustomForm(false);
    setAddedFeedback(`Scheduled custom ${customPlatform} post`);
    setTimeout(() => setAddedFeedback(null), 2400);
  };

  const handleRunQueuePublish = async (
    mode: 'live' | 'manual',
    singlePostId?: string
  ) => {
    if (publishingMode) return;
    setPublishingMode(mode);
    setPublishNotice(null);
    try {
      const res = await fetch('/api/scheduler/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...adminAuthHeaders },
        body: JSON.stringify({
          mode,
          postId: singlePostId,
          posts: scheduledPosts,
          platformAuths,
        }),
      });
      const data = (await res.json()) as {
        posts?: ScheduledPost[];
        logs?: PublishLogEntry[];
        publishedCount?: number;
        manualReadyCount?: number;
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Queue publish run failed.');
      }
      if (Array.isArray(data.posts)) {
        onUpdateScheduledPosts(data.posts);
      }
      if (Array.isArray(data.logs)) {
        setPublishLogs(data.logs);
      }
      setPublishNotice(
        mode === 'live'
          ? `Live dispatch finished: ${data.publishedCount ?? 0} post(s) published via active connectors.`
          : `Manual drafts prepared: ${data.manualReadyCount ?? 0}. Publish natively, then confirm each post in Publishing Center.`
      );
    } catch (err) {
      setPublishNotice(
        err instanceof Error ? err.message : 'Queue publish error.'
      );
    } finally {
      setPublishingMode(null);
    }
  };

  const getManualPostText = (post: ScheduledPost) => {
    const mainText = post.threadParts?.length ? post.threadParts.join('\n\n') : post.content;
    return `${mainText}${post.hashtags?.length ? `\n\n${post.hashtags.join(' ')}` : ''}`;
  };

  const handleManualAction = async (
    postId: string,
    action: 'opened' | 'confirm' | 'skip'
  ) => {
    try {
      const res = await fetch(
        `/api/scheduler/manual-drafts/${encodeURIComponent(postId)}/${action}`,
        {
          method: 'POST',
          headers: adminAuthHeaders,
        },
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Manual publishing action failed.');
      if (Array.isArray(data.posts)) onUpdateScheduledPosts(data.posts);
      setPublishNotice(data.message || 'Manual publishing state updated.');
    } catch (err) {
      setPublishNotice(err instanceof Error ? err.message : 'Manual publishing action failed.');
    }
  };

  const handleCloseAssistedBrowser = async () => {
    try {
      const response = await fetch('/api/scheduler/browser', { method: 'DELETE', headers: adminAuthHeaders });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Unable to close assisted browser.');
      setBrowserStatus('ready');
      setPublishNotice('Assisted browser session closed.');
    } catch (err) {
      setPublishNotice(err instanceof Error ? err.message : 'Unable to close assisted browser.');
    }
  };

  const handleOpenAssistedBrowser = async (platformToOpen: SocialPlatform) => {
    setBrowserBusyPlatform(platformToOpen);
    try {
      const response = await fetch('/api/scheduler/browser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...adminAuthHeaders },
        body: JSON.stringify({ platform: platformToOpen }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Assisted browser could not be opened.');
      setBrowserStatus('running');
      setPublishNotice(data.message || `${platformToOpen} opened in assisted browser.`);
      const post = scheduledPosts.find((item) => item.platform === platformToOpen && (item.manualPublishState === 'awaiting_creator' || item.manualPublishState === 'opened'));
      if (post) await handleManualAction(post.id, 'opened');
    } catch (err) {
      setPublishNotice(err instanceof Error ? err.message : 'Assisted browser could not be opened.');
    } finally {
      setBrowserBusyPlatform(null);
    }
  };

  const platformComposerUrls: Record<SocialPlatform, string> = {
    Instagram: 'https://www.instagram.com/',
    TikTok: 'https://www.tiktok.com/upload',
    YouTube: 'https://studio.youtube.com/',
    X: 'https://x.com/compose/post',
    LinkedIn: 'https://www.linkedin.com/feed/',
    Facebook: 'https://www.facebook.com/',
    Threads: 'https://www.threads.net/',
    Pinterest: 'https://www.pinterest.com/pin-creation-tool/',
    Snapchat: 'https://my.snapchat.com/',
    Reddit: 'https://www.reddit.com/submit',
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
    const optSlot = optimization?.optimalSlots.find(
      (s) => s.platform === variant.platform
    );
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
      scheduledAt: optSlot?.suggestedAt || defaultDateTime,
      optimalScore: optSlot?.trafficScore,
      optimalWindowLabel: optSlot?.displayWindow || variant.bestTime,
      status: 'Queued',
    };
    applyQueueUpdate([newPost, ...scheduledPosts]);
    setAddedFeedback(`${variant.platform} queued`);
    setTimeout(() => setAddedFeedback(null), 2000);
  };

  const addAllVariantsToSchedule = () => {
    if (variants.length === 0) return;
    const batch: ScheduledPost[] = variants.map((variant) => {
      const optSlot = optimization?.optimalSlots.find(
        (s) => s.platform === variant.platform
      );
      return {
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
        scheduledAt: optSlot?.suggestedAt || defaultDateTime,
        optimalScore: optSlot?.trafficScore,
        optimalWindowLabel: optSlot?.displayWindow || variant.bestTime,
        status: 'Queued',
      };
    });
    applyQueueUpdate([...batch, ...scheduledPosts]);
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
      applyQueueUpdate(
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

      applyQueueUpdate(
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
    applyQueueUpdate(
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

  const visibleQueue = scheduledPosts.filter((p) => {
    if (queueFilter !== 'All' && p.platform !== queueFilter) return false;
    if (statusFilter !== 'All' && p.status !== statusFilter) return false;
    return true;
  });

  const collisionReport = useMemo(
    () => detectScheduleCollisions(scheduledPosts),
    [scheduledPosts]
  );

  const handleApplyStaggerSlot = (postId: string) => {
    const info = collisionReport.byPostId[postId];
    if (!info) return;
    const nextPosts = scheduledPosts.map((item) =>
      item.id === postId
        ? {
            ...item,
            scheduledAt: info.suggestedStaggerAt,
            optimalScore: scoreSlotTraffic(item.platform, info.suggestedStaggerAt),
          }
        : item
    );
    applyQueueUpdate(nextPosts);
    setAddedFeedback(
      `Staggered ${info.platform} post to ${info.suggestedStaggerAt.replace('T', ' ')}`
    );
    setTimeout(() => setAddedFeedback(null), 2400);
  };

  const handleAutoStaggerAll = () => {
    const result = autoStaggerScheduleConflicts(scheduledPosts);
    if (result.adjustedCount === 0) return;
    applyQueueUpdate(result.posts);
    setAddedFeedback(
      `Auto-staggered ${result.adjustedCount} conflicting post(s) into clear slots`
    );
    setTimeout(() => setAddedFeedback(null), 2600);
  };

  return (
    <div className="space-y-6 sm:space-y-8">
      <section className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-[#0D1424]">
        <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200">Server admin token <span className="font-normal text-slate-500">(required for server queue, scheduling and publishing)</span></label>
        <input type="password" autoComplete="off" value={adminToken} onChange={(event) => onAdminTokenChange(event.target.value)} placeholder="Enter PULSECRAFT_ADMIN_TOKEN" className="mt-2 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white" />
        <p className="mt-1.5 text-[11px] text-slate-500">Shared with Server Control Center and platform settings. Kept in app memory only.</p>
      </section>
      {/* 1. Core Message -> Platform-Specific Variations Generator */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
              Multi-Platform Content Repurposer &amp; Scheduler
            </h1>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Transform a single core message into short, punchy tweets with hashtags for Twitter/X, visual-focused descriptions for Instagram, and thought-leadership posts for LinkedIn — plus all 10 channels.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setSelectedPlatforms(['X', 'Instagram', 'LinkedIn'])
              }
              className="min-h-[38px] rounded-lg border border-indigo-200 dark:border-indigo-500/40 bg-indigo-50 dark:bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 whitespace-nowrap"
            >
              X + IG + LinkedIn (Core Trio)
            </button>
            <button
              type="button"
              onClick={() =>
                setSelectedPlatforms([
                  'Instagram',
                  'TikTok',
                  'YouTube',
                  'Snapchat',
                ])
              }
              className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 whitespace-nowrap"
            >
              Short-Form Video
            </button>
            <button
              type="button"
              onClick={() => setSelectedPlatforms([...PLATFORMS])}
              className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 whitespace-nowrap"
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
                  className={`min-h-[48px] text-left rounded-lg border px-3 py-2 transition-colors ${
                    active
                      ? 'border-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 text-indigo-900 dark:text-indigo-200'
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
              Single Core Message / Campaign Brief
            </label>
            <textarea
              id="core-idea-input"
              rows={3}
              value={coreIdea}
              onChange={(e) => setCoreIdea(e.target.value)}
              placeholder="Paste one core message or announcement to generate X tweets, Instagram visual descriptions, and LinkedIn thought-leadership posts..."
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
                <span>Optional Reference URL (Gemini URL Context)</span>
              </label>
              <input
                id="reference-url-input"
                type="url"
                value={referenceUrl}
                onChange={(e) => setReferenceUrl(e.target.value)}
                placeholder="https://example.com/product-or-article"
                className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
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
                className="w-full min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 tabular-nums"
              />
            </div>

            <div className="md:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={
                  loading || !coreIdea.trim() || selectedPlatforms.length === 0
                }
                className="w-full min-h-[40px] inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                {loading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>
                  {loading
                    ? 'Generating Variations...'
                    : `Generate (${selectedPlatforms.length}) Variations`}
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

      {/* Platform-Adapted Drafts */}
      {variants.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Platform-Specific Variations ({variants.length})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Fine-tune lengths, X tweet thread parts, visual specs, and hashtags before adding to the queue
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
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-indigo-500 transition-colors whitespace-nowrap"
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
                        {variant.mediaSpec} · Peak: {variant.bestTime}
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
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      Adapted Style:
                    </span>{' '}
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
                      <span>Add to Queue</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* 2. Peak Traffic Optimizer & Dispatch Readiness Audit */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-4 sm:p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h2 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
              <span>Peak Traffic Schedule Optimizer &amp; Readiness Audit</span>
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Computes optimal peak-traffic windows across your queue and verifies live Platform Auth scopes, approval gates, and daily rate caps before dispatch.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Audience timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              {TIMEZONES.map((tz) => (
                <option key={tz.id} value={tz.id}>
                  {tz.label}
                </option>
              ))}
            </select>

            <select
              aria-label="Publishing cadence"
              value={cadence}
              onChange={(e) => setCadence(e.target.value as SchedulerCadence)}
              className="min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-1.5 text-xs font-medium text-slate-800 dark:text-slate-200"
            >
              <option value="prime">Prime Windows Only</option>
              <option value="balanced">Balanced Daily</option>
              <option value="high">High-Frequency</option>
            </select>

            <button
              type="button"
              onClick={handleRunOptimization}
              disabled={optLoading}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-slate-900 dark:bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {optLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>
                {optLoading
                  ? 'Computing Peak Slots...'
                  : 'Optimize Peak Windows & Audit'}
              </span>
            </button>
          </div>
        </div>

        {optError && (
          <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-400">
            {optError}
          </div>
        )}

        {optimization ? (
          <div className="space-y-5">
            {/* 4-Stage Pipeline Status Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {optimization.stages.map((st) => (
                <div
                  key={st.stage}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {st.stage}
                    </span>
                    <span
                      className={`font-mono text-[11px] font-medium ${
                        st.status === 'passed'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : st.status === 'blocked'
                            ? 'text-red-600 dark:text-red-400'
                            : 'text-amber-600 dark:text-amber-400'
                      }`}
                    >
                      {st.status}
                    </span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                    {st.detail}
                  </p>
                </div>
              ))}
            </div>

            {/* Recommended Peak Traffic Slots */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Peak Traffic Window Suggestions ({timezone})
                </p>
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Queue Avg Traffic Score: {optimization.averageCurrentScore}/100 →{' '}
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    {optimization.averageOptimizedScore}/100
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
                {optimization.optimalSlots
                  .filter(
                    (s) =>
                      selectedPlatforms.includes(s.platform) ||
                      s.platform === platform
                  )
                  .slice(0, 5)
                  .map((slot) => (
                    <div
                      key={slot.platform}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 p-3 flex flex-col justify-between gap-2"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-900 dark:text-slate-100">
                            {slot.platform}
                          </span>
                          <span className="font-mono text-emerald-600 dark:text-emerald-400 tabular-nums">
                            {slot.trafficScore}/100
                          </span>
                        </div>
                        <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400 tabular-nums">
                          {slot.displayWindow}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">
                          {slot.rationale}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDefaultDateTime(slot.suggestedAt)}
                        className="w-full rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1424] px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-indigo-400 transition-colors"
                      >
                        Use {slot.suggestedAt.slice(11, 16)} Slot
                      </button>
                    </div>
                  ))}
              </div>
            </div>

            {/* Optimized Rollout Timeline & Auth Readiness */}
            {optimization.items.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    Optimized Queue Rollout Plan ({optimization.items.length} posts)
                  </p>
                  <button
                    type="button"
                    onClick={handleApplyOptimalTimes}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 dark:border-indigo-500/50 bg-indigo-50 dark:bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 transition-colors"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    <span>Apply Optimal Peak Times to Queue</span>
                  </button>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900/75 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="py-2.5 px-3 font-medium">Post</th>
                        <th className="py-2.5 px-3 font-medium">Current → Optimal</th>
                        <th className="py-2.5 px-3 font-medium">Auth &amp; Daily Cap</th>
                        <th className="py-2.5 px-3 font-medium text-right">Dispatch Readiness</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                      {optimization.items.map((item) => (
                        <tr key={item.postId}>
                          <td className="py-2.5 px-3">
                            <p className="font-semibold text-slate-900 dark:text-slate-100">
                              {item.platform} · {item.title}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              {item.stepNotes[1] || item.stepNotes[0]}
                            </p>
                          </td>
                          <td className="py-2.5 px-3 font-mono text-[11px] tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {item.currentScheduledAt.replace('T', ' ')} ({item.currentTrafficScore}) →{' '}
                            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                              {item.optimizedScheduledAt.replace('T', ' ')} ({item.optimalTrafficScore})
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-[11px] text-slate-600 dark:text-slate-400 tabular-nums whitespace-nowrap">
                            {item.approvalMode} · {item.dailyCapUsed}/{item.dailyCapLimit}/day
                          </td>
                          <td className="py-2.5 px-3 text-right font-medium whitespace-nowrap">
                            <span
                              className={
                                item.verdict === 'Ready for Live Dispatch' ||
                                item.verdict === 'Already Published'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : item.verdict === 'Blocked by Policy'
                                    ? 'text-red-600 dark:text-red-400'
                                    : 'text-amber-600 dark:text-amber-300'
                              }
                            >
                              {item.verdict}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-4 text-xs text-slate-500 dark:text-slate-400">
            Click <strong>Optimize Peak Windows &amp; Audit</strong> to score peak-traffic hours, detect spacing conflicts, and verify live OAuth dispatch readiness against your Platform Auth settings.
          </div>
        )}
      </section>

      {/* 3. Publishing Queue Management System */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-slate-100">
              Scheduled Multi-Platform Queue ({visibleQueue.length})
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Synced with backend queue &amp; local workspace · Dispatch live via Direct Connector (Local Bridge / Webhook / Token) or confirm manually
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {addedFeedback && (
              <span className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {addedFeedback}
              </span>
            )}

            <button
              type="button"
              onClick={() => setShowCustomForm((prev) => !prev)}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 dark:border-indigo-500/45 bg-indigo-50 dark:bg-indigo-500/15 px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-200 hover:bg-indigo-100 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{showCustomForm ? 'Close Composer' : 'New Custom Post'}</span>
            </button>

            <button
              type="button"
              onClick={handlePromoteQueuedToReady}
              disabled={!scheduledPosts.some((p) => p.status === 'Queued')}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 disabled:opacity-45 whitespace-nowrap"
            >
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
              <span>Approve Queued → Ready</span>
            </button>

            <button
              type="button"
              disabled={publishingMode !== null}
              onClick={() => handleRunQueuePublish('live')}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {publishingMode === 'live' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Send className="h-3.5 w-3.5" />
              )}
              <span>Dispatch Live</span>
            </button>

            <button
              type="button"
              disabled={publishingMode !== null}
              onClick={() => handleRunQueuePublish('manual')}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              {publishingMode === 'manual' ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Check className="h-3.5 w-3.5 text-emerald-600" />
              )}
              <span>Prepare Manual Drafts</span>
            </button>

            <button
              type="button"
              disabled={visibleQueue.length === 0 || bulkHashtagLoading}
              onClick={handleBulkSuggestHashtags}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap"
            >
              {bulkHashtagLoading ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Hash className="h-3.5 w-3.5" />
              )}
              <span>
                {bulkHashtagLoading ? 'Tagging...' : 'AI Hashtags (All)'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>

            {onJumpToAuth && (
              <button
                type="button"
                onClick={onJumpToAuth}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 whitespace-nowrap"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Auth Policies</span>
              </button>
            )}

            {onJumpToWorkspace && (
              <button
                type="button"
                onClick={onJumpToWorkspace}
                className="min-h-[36px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 whitespace-nowrap"
              >
                <CalendarPlus className="h-3.5 w-3.5" />
                <span>Sync Calendar</span>
              </button>
            )}
          </div>
        </div>

        {/* Inline Custom Post Scheduler Form */}
        {showCustomForm && (
          <form
            onSubmit={handleCreateCustomPost}
            className="rounded-xl border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50/40 dark:bg-indigo-500/10 p-4 space-y-3"
          >
            <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Schedule Custom Post Directly to Queue
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label
                  htmlFor="custom-post-platform"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                >
                  Platform
                </label>
                <select
                  id="custom-post-platform"
                  value={customPlatform}
                  onChange={(e) =>
                    setCustomPlatform(e.target.value as SocialPlatform)
                  }
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-2.5 py-1.5 text-xs text-slate-900 dark:text-slate-100"
                >
                  {PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="custom-post-title"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                >
                  Post Title
                </label>
                <input
                  id="custom-post-title"
                  type="text"
                  required
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  placeholder="e.g., Q1 Gear Breakdown Carousel"
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <div className="space-y-1">
                <label
                  htmlFor="custom-post-dt"
                  className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                >
                  Schedule Slot
                </label>
                <input
                  id="custom-post-dt"
                  type="datetime-local"
                  value={customDateTime}
                  onChange={(e) => setCustomDateTime(e.target.value)}
                  className="w-full min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label
                htmlFor="custom-post-content"
                className="block text-[11px] font-medium text-slate-600 dark:text-slate-400"
              >
                Post Copy / Caption
              </label>
              <textarea
                id="custom-post-content"
                rows={3}
                required
                value={customContent}
                onChange={(e) => setCustomContent(e.target.value)}
                placeholder="Write your post copy..."
                className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                aria-label="Custom post hashtags"
                type="text"
                value={customHashtags}
                onChange={(e) => setCustomHashtags(e.target.value)}
                placeholder="#CreatorEconomy #VideoWorkflow"
                className="flex-1 min-w-[200px] min-h-[38px] rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-1.5 text-xs font-mono text-indigo-700 dark:text-indigo-300"
              />
              <button
                type="submit"
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add to Schedule</span>
              </button>
            </div>
          </form>
        )}

        {publishNotice && (
          <div className="rounded-lg border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50 dark:bg-indigo-500/15 px-3 py-2 text-xs text-indigo-800 dark:text-indigo-200">
            {publishNotice}
          </div>
        )}

        {hashtagError && (
          <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-400">
            {hashtagError}
          </div>
        )}

        {(projectConfig?.autoFlagCollisions ?? true) &&
          (collisionReport.exactConflictCount > 0 ||
            collisionReport.tightSpacingCount > 0) && (
          <div
            role="status"
            className="rounded-xl border border-amber-300 dark:border-amber-500/45 bg-amber-50/90 dark:bg-amber-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-0.5">
                <p className="text-xs font-semibold text-amber-900 dark:text-amber-200 tabular-nums">
                  {collisionReport.exactConflictCount > 0
                    ? `${collisionReport.exactConflictCount} same-time platform conflict(s) flagged in queue`
                    : `${collisionReport.tightSpacingCount} tight-spacing slot(s) flagged on same platform`}
                </p>
                <p className="text-[11px] text-amber-800 dark:text-amber-300/90">
                  Multiple queued posts competing in the exact same time window cannibalize reach. Apply a suggested staggered time slot per post or auto-stagger all conflicts below.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAutoStaggerAll}
              className="min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0"
            >
              <Clock className="h-3.5 w-3.5" />
              <span>Auto-Stagger All Conflicts</span>
            </button>
          </div>
        )}

        {/* Filter Row: Platform + Status */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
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

          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 shrink-0">
            {(['All', 'Queued', 'Ready', 'Published'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  statusFilter === st
                    ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>
        </div>

        <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
          {visibleQueue.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
              No scheduled posts match this filter. Generate variations above to add posts to your queue.
            </div>
          ) : (
            visibleQueue.map((post) => {
              const collision = collisionReport.byPostId[post.id];
              return (
              <div
                key={post.id}
                className={`py-4 space-y-2.5 ${
                  collision
                    ? collision.isExactConflict
                      ? 'my-2 rounded-xl border border-amber-300 dark:border-amber-500/45 bg-amber-50/55 dark:bg-amber-500/10 px-4'
                      : 'my-2 rounded-xl border border-slate-200 dark:border-amber-500/25 bg-amber-50/25 dark:bg-amber-500/5 px-4'
                    : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100 flex flex-wrap items-center gap-2">
                      <span>{post.title}</span>
                      {collision && (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {collision.isExactConflict
                              ? 'Same-Time Platform Conflict'
                              : 'Tight Platform Spacing'}
                          </span>
                        </span>
                      )}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {post.platform}
                      </span>
                      <span aria-hidden="true">·</span>
                      <input
                        aria-label={`Scheduled time for ${post.title}`}
                        type="datetime-local"
                        value={post.scheduledAt}
                        onChange={(e) =>
                          applyQueueUpdate(
                            scheduledPosts.map((item) =>
                              item.id === post.id
                                ? { ...item, scheduledAt: e.target.value }
                                : item
                            )
                          )
                        }
                        className={`rounded border px-2 py-0.5 text-xs font-mono ${
                          collision?.isExactConflict
                            ? 'border-amber-400 dark:border-amber-500/70 bg-white dark:bg-slate-900 text-amber-900 dark:text-amber-200'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 text-slate-700 dark:text-slate-200'
                        }`}
                      />
                      <span aria-hidden="true">·</span>
                      <span>{post.mediaSpec}</span>
                      {typeof post.optimalScore === 'number' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                            Peak Fit {post.optimalScore}/100
                          </span>
                        </>
                      )}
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

                    {post.status !== 'Published' && (
                      <>
                        <button
                          type="button"
                          disabled={publishingMode !== null}
                          onClick={() => handleRunQueuePublish('live', post.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-200 dark:border-emerald-500/35 bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 disabled:opacity-50 transition-colors whitespace-nowrap"
                        >
                          <Send className="h-3 w-3" />
                          <span>Publish Live</span>
                        </button>
                        {post.manualPublishState !== 'awaiting_creator' && post.manualPublishState !== 'opened' && (
                          <button
                            type="button"
                            disabled={publishingMode !== null}
                            onClick={() => handleRunQueuePublish('manual', post.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors whitespace-nowrap"
                          >
                            <Copy className="h-3 w-3 text-indigo-600" />
                            <span>Prepare Manual Draft</span>
                          </button>
                        )}
                      </>
                    )}

                    <select
                      aria-label={`Schedule status for ${post.title}`}
                      value={post.status}
                      onChange={(e) =>
                        applyQueueUpdate(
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
                        applyQueueUpdate(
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

                {collision && (
                  <div className="rounded-lg border border-amber-200 dark:border-amber-500/35 bg-white/85 dark:bg-[#0D1424]/90 px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-medium text-amber-900 dark:text-amber-200 truncate">
                        {collision.isExactConflict
                          ? `Overlaps on ${collision.platform} at ${collision.scheduledAt.replace('T', ' ')} with: ${collision.conflictingTitles.join(', ')}`
                          : `Within ${Math.round(collision.minSpacingMinutes / 60)}h recommended spacing on ${collision.platform} of: ${collision.conflictingTitles.join(', ')}`}
                      </p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-300">
                        Suggested staggered slot:{' '}
                        <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                          {collision.suggestedStaggerAt.replace('T', ' ')}
                        </span>{' '}
                        · {collision.staggerReason}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleApplyStaggerSlot(post.id)}
                      className="min-h-[34px] inline-flex items-center gap-1.5 rounded-md bg-amber-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-amber-700 transition-colors whitespace-nowrap shrink-0"
                    >
                      <span>Move to {collision.suggestedStaggerAt.slice(5).replace('T', ' ')}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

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
              );
            })
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900/40 p-3">
          <div>
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">Publishing reminders & browser assistance</p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Due posts are checked every minute while this screen is open. Browser mode is optional and local-only.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={() => void requestNotificationPermission()} className="rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800">
              {notificationPermission === 'granted' ? 'Desktop Alerts On' : 'Enable Desktop Alerts'}
            </button>
            <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300">Browser: {browserStatus}</span>
            {browserStatus === 'running' && (
              <button type="button" onClick={() => void handleCloseAssistedBrowser()} className="rounded-md border border-rose-200 dark:border-rose-500/30 px-3 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10">
                Close Browser
              </button>
            )}
          </div>
        </div>

        {/* Creator-controlled Manual Publishing Center */}
        {scheduledPosts.some((post) => post.manualPublishState === 'awaiting_creator' || post.manualPublishState === 'opened') && (
          <section className="mt-5 rounded-xl border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50/50 dark:bg-indigo-500/5 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Manual Publishing Center</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">Copy your platform-ready draft, publish it yourself, then confirm. PulseCraft will not mark it published before your confirmation.</p>
              </div>
              <span className="rounded-full bg-indigo-100 dark:bg-indigo-500/15 px-2.5 py-1 text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                {scheduledPosts.filter((post) => post.manualPublishState === 'awaiting_creator' || post.manualPublishState === 'opened').length} awaiting you
              </span>
            </div>
            <div className="space-y-3">
              {scheduledPosts.filter((post) => post.manualPublishState === 'awaiting_creator' || post.manualPublishState === 'opened').map((post) => (
                <article key={post.id} className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">{post.platform} · {post.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">Scheduled: {post.scheduledAt.replace('T', ' ')} · {post.manualPublishState === 'opened' ? 'Platform opened' : 'Ready for creator'}</p>
                    </div>
                    <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300">Awaiting confirmation</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">Media requirement: {post.mediaSpec || 'No media requirement specified'}</p>
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-300 whitespace-pre-line">{getManualPostText(post)}</p>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={() => handleCopyText(`manual-${post.id}`, getManualPostText(post))} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800">
                      {copiedKey === `manual-${post.id}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                      {copiedKey === `manual-${post.id}` ? 'Copied' : 'Copy Full Post'}
                    </button>
                    <button type="button" onClick={() => { window.open(platformComposerUrls[post.platform], '_blank', 'noopener,noreferrer'); void handleManualAction(post.id, 'opened'); }} className="inline-flex items-center gap-1.5 rounded-md border border-indigo-200 dark:border-indigo-500/40 bg-indigo-50 dark:bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100">
                      <ExternalLink className="h-3.5 w-3.5" /> Open {post.platform}
                    </button>
                    <button type="button" disabled={browserBusyPlatform !== null || browserStatus !== 'ready' && browserStatus !== 'running'} onClick={() => void handleOpenAssistedBrowser(post.platform)} className="inline-flex items-center gap-1.5 rounded-md border border-violet-200 dark:border-violet-500/40 px-3 py-1.5 text-xs font-medium text-violet-700 dark:text-violet-300 hover:bg-violet-50 dark:hover:bg-violet-500/10 disabled:opacity-40">
                      <ExternalLink className="h-3.5 w-3.5" /> {browserBusyPlatform === post.platform ? 'Opening…' : 'Assisted Browser'}
                    </button>
                    <button type="button" onClick={() => void handleManualAction(post.id, 'confirm')} className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" /> I Published This
                    </button>
                    <button type="button" onClick={() => void handleManualAction(post.id, 'skip')} className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800">
                      Skip
                    </button>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {publishNotice && (
          <p role="status" className="mt-3 text-xs text-indigo-700 dark:text-indigo-300">{publishNotice}</p>
        )}

        {/* Queue Dispatch Execution Log */}
        {publishLogs.length > 0 && (
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Queue Dispatch History ({publishLogs.length})
            </h3>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {publishLogs.slice(0, 12).map((log) => (
                <div
                  key={log.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      {log.platform} · {log.title}
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {log.detail}
                    </p>
                  </div>
                  <div className="text-right font-mono text-[11px] shrink-0 tabular-nums">
                    <span
                      className={
                        log.outcome === 'Published'
                          ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                          : log.outcome === 'Skipped'
                            ? 'text-slate-500 dark:text-slate-400 font-semibold'
                            : log.outcome === 'Blocked' || log.outcome === 'Failed'
                              ? 'text-red-600 dark:text-red-400 font-semibold'
                              : 'text-amber-600 dark:text-amber-300 font-semibold'
                      }
                    >
                      {log.outcome}
                    </span>
                    <span className="text-slate-400 ml-2">
                      {log.mode} · {log.timestamp.slice(11, 19)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
