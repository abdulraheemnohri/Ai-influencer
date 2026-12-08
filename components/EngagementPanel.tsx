'use client';

import React, { useState } from 'react';
import {
  Sparkles,
  Check,
  Copy,
  Archive,
  SendHorizontal,
  Plus,
  Loader2,
  ShieldCheck,
  AlertTriangle,
  ShieldAlert,
  RefreshCw,
  Search,
  MessageCircle,
  Mail,
} from 'lucide-react';
import {
  PLATFORMS,
  PLATFORM_SPECS,
  type SocialComment,
  type SocialPlatform,
  type MessageChannelType,
  type CommentSentiment,
  type CommentIntent,
} from '@/lib/studio-types';

interface EngagementPanelProps {
  platform: SocialPlatform;
  comments: SocialComment[];
  onUpdateComments: (next: SocialComment[]) => void;
  brandVoice: string;
  onChangeBrandVoice: (voice: string) => void;
}

type ChannelFilter = 'All' | MessageChannelType;

type InboxFilter =
  | 'All'
  | 'Pending'
  | 'Question'
  | 'BrandCollab'
  | 'SupportRequest'
  | 'Negative'
  | 'Approved'
  | 'Replied';

const INBOX_FILTERS: InboxFilter[] = [
  'All',
  'Pending',
  'Question',
  'BrandCollab',
  'SupportRequest',
  'Negative',
  'Approved',
  'Replied',
];

export default function EngagementPanel({
  platform,
  comments,
  onUpdateComments,
  brandVoice,
  onChangeBrandVoice,
}: EngagementPanelProps) {
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('All');
  const [platformFilter, setPlatformFilter] = useState<'All' | SocialPlatform>('All');
  const [inboxFilter, setInboxFilter] = useState<InboxFilter>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [model, setModel] = useState<'gemini-4-hydrogen' | 'gemini-3.1-flash-lite'>(
    'gemini-4-hydrogen'
  );
  const [replyPolicy, setReplyPolicy] = useState(
    'Thank supporters warmly; answer product & gear support questions clearly; route sponsorship DMs & comments to partnerships inbox; leave spam/trolls blank and mark Escalate.'
  );
  const [batchLoading, setBatchLoading] = useState(false);
  const [singleLoadingId, setSingleLoadingId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add incoming comment or direct message form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newMessageType, setNewMessageType] =
    useState<MessageChannelType>('Direct Message');
  const [newPlatform, setNewPlatform] = useState<SocialPlatform>(platform);
  const [newAuthor, setNewAuthor] = useState('');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newCommentText, setNewCommentText] = useState('');

  const filteredComments = comments.filter((c) => {
    const type: MessageChannelType = c.messageType || 'Comment';
    if (c.status === 'Archived' && inboxFilter !== 'All') return false;
    if (channelFilter !== 'All' && type !== channelFilter) return false;
    if (platformFilter !== 'All' && c.platform !== platformFilter) return false;
    if (inboxFilter === 'Pending') return c.status === 'Pending';
    if (inboxFilter === 'Approved') return c.status === 'Approved';
    if (inboxFilter === 'Replied') return c.status === 'Replied';
    if (inboxFilter === 'Question') return c.intent === 'Question';
    if (inboxFilter === 'BrandCollab') return c.intent === 'BrandCollab';
    if (inboxFilter === 'SupportRequest') return c.intent === 'SupportRequest';
    if (inboxFilter === 'Negative') {
      return c.sentiment === 'Negative' || c.sentiment === 'Constructive';
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = `${c.authorHandle} ${c.postTitle} ${c.commentText} ${
        c.detectedTone || ''
      } ${c.intent || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return c.status !== 'Archived';
  });

  const pendingTargets = filteredComments.filter((c) => c.status === 'Pending');
  const commentCount = comments.filter(
    (c) => c.status !== 'Archived' && (c.messageType || 'Comment') === 'Comment'
  ).length;
  const dmCount = comments.filter(
    (c) => c.status !== 'Archived' && c.messageType === 'Direct Message'
  ).length;

  const runEngagementAnalysis = async (targets: SocialComment[]) => {
    if (targets.length === 0) return;
    setError(null);
    const res = await fetch('/api/ai/engagement', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        comments: targets.map((c) => ({
          id: c.id,
          platform: c.platform,
          messageType: c.messageType || 'Comment',
          authorHandle: c.authorHandle,
          postTitle: c.postTitle,
          commentText: c.commentText,
        })),
        brandVoice,
        replyPolicy,
        model,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Failed to analyze incoming messages.');
    }

    const resultMap = new Map<
      string,
      {
        detectedTone: string;
        sentiment: CommentSentiment;
        sentimentScore: number;
        intent: CommentIntent;
        urgency: 'High' | 'Normal' | 'Low';
        brandSafety: 'Safe' | 'Caution' | 'Escalate';
        analysisSummary: string;
        suggestedReply: string;
      }
    >();

    for (const item of data.results || []) {
      if (item && item.id) {
        resultMap.set(item.id, item);
      }
    }

    onUpdateComments(
      comments.map((c) => {
        const match = resultMap.get(c.id);
        if (!match) return c;
        return {
          ...c,
          detectedTone: match.detectedTone,
          sentiment: match.sentiment,
          sentimentScore: match.sentimentScore,
          intent: match.intent,
          urgency: match.urgency,
          brandSafety: match.brandSafety,
          analysisSummary: match.analysisSummary,
          suggestedReply: match.suggestedReply,
        };
      })
    );
  };

  const handleBatchAnalyze = async () => {
    if (pendingTargets.length === 0 || batchLoading) return;
    setBatchLoading(true);
    try {
      await runEngagementAnalysis(pendingTargets);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Batch analysis failed.');
    } finally {
      setBatchLoading(false);
    }
  };

  const handleSingleAnalyze = async (comment: SocialComment) => {
    if (singleLoadingId) return;
    setSingleLoadingId(comment.id);
    try {
      await runEngagementAnalysis([comment]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reply drafting failed.');
    } finally {
      setSingleLoadingId(null);
    }
  };

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAuthor.trim() || !newCommentText.trim()) return;
    const item: SocialComment = {
      id: `${newMessageType === 'Direct Message' ? 'dm' : 'cmt'}-${crypto
        .randomUUID()
        .slice(0, 8)}`,
      platform: newPlatform,
      messageType: newMessageType,
      authorHandle: newAuthor.trim(),
      postTitle:
        newPostTitle.trim() ||
        (newMessageType === 'Direct Message'
          ? `DM Thread · ${newPlatform} Inbox`
          : `${newPlatform} Recent Post`),
      commentText: newCommentText.trim(),
      receivedAt: 'Just now',
      suggestedReply: '',
      status: 'Pending',
    };
    onUpdateComments([item, ...comments]);
    setNewAuthor('');
    setNewPostTitle('');
    setNewCommentText('');
    setShowAddForm(false);
  };

  const handleCopyAndApprove = async (comment: SocialComment) => {
    if (!comment.suggestedReply.trim()) return;
    try {
      await navigator.clipboard.writeText(comment.suggestedReply);
      setCopiedId(comment.id);
      setTimeout(() => setCopiedId((prev) => (prev === comment.id ? null : prev)), 1800);
    } catch {
      // Clipboard fallback ignored cleanly
    }
    onUpdateComments(
      comments.map((c) =>
        c.id === comment.id ? { ...c, status: 'Approved' } : c
      )
    );
  };

  const updateField = (id: string, patch: Partial<SocialComment>) => {
    onUpdateComments(
      comments.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const renderSafetyLabel = (safety?: SocialComment['brandSafety']) => {
    if (safety === 'Escalate') {
      return (
        <span className="inline-flex items-center gap-1 font-medium text-red-700 dark:text-red-400">
          <ShieldAlert className="h-3.5 w-3.5" />
          <span>Escalate</span>
        </span>
      );
    }
    if (safety === 'Caution') {
      return (
        <span className="inline-flex items-center gap-1 font-medium text-amber-700 dark:text-amber-300">
          <AlertTriangle className="h-3.5 w-3.5" />
          <span>Caution</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 font-medium text-emerald-700 dark:text-emerald-400">
        <ShieldCheck className="h-3.5 w-3.5" />
        <span>Safe</span>
      </span>
    );
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Header & Voice Policy Config */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-4 sm:p-6 space-y-4 sm:space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <h1 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-slate-100">
              Comments &amp; Direct Messages AI Monitor
            </h1>
            <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              Monitor incoming public comments and private DMs across all 10 platforms, detect user tone and intent, and draft helpful, brand-aligned responses.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5">
            <select
              aria-label="Select engagement AI model"
              value={model}
              onChange={(e) =>
                setModel(
                  e.target.value as 'gemini-4-hydrogen' | 'gemini-3.1-flash-lite'
                )
              }
              className="min-h-[44px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:outline-none"
            >
              <option value="gemini-4-hydrogen">Gemini 4 Hydrogen (Free Tier)</option>
              <option value="gemini-3.1-flash-lite">Gemini 3.1 Flash-Lite (Free Tier)</option>
            </select>

            <div className="grid grid-cols-2 sm:flex gap-2.5">
              <button
                type="button"
                onClick={() => setShowAddForm((v) => !v)}
                className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Log Input</span>
              </button>

              <button
                type="button"
                disabled={batchLoading || pendingTargets.length === 0}
                onClick={handleBatchAnalyze}
                className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
              >
                {batchLoading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                <span>
                  {batchLoading
                    ? 'Analyzing...'
                    : `Analyze (${pendingTargets.length})`}
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-3 border-t border-slate-100 dark:border-slate-800/70">
          <div className="space-y-1.5">
            <label
              htmlFor="engagement-voice"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Brand Voice Profile
            </label>
            <input
              id="engagement-voice"
              type="text"
              value={brandVoice}
              onChange={(e) => onChangeBrandVoice(e.target.value)}
              className="w-full min-h-[42px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="engagement-policy"
              className="block text-xs font-medium text-slate-600 dark:text-slate-400"
            >
              Comment &amp; DM Response Guidelines
            </label>
            <input
              id="engagement-policy"
              type="text"
              value={replyPolicy}
              onChange={(e) => setReplyPolicy(e.target.value)}
              className="w-full min-h-[42px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:bg-white dark:focus:bg-slate-900 focus:outline-none"
            />
          </div>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleAddComment}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 p-4 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Log Incoming Message for Tone &amp; Intent Analysis
              </span>
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/80 dark:bg-slate-900/90">
                {(['Comment', 'Direct Message'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setNewMessageType(type)}
                    className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      newMessageType === type
                        ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select
                aria-label="Message platform"
                value={newPlatform}
                onChange={(e) => setNewPlatform(e.target.value as SocialPlatform)}
                className="min-h-[42px] sm:min-h-0 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={newAuthor}
                onChange={(e) => setNewAuthor(e.target.value)}
                placeholder="Sender handle (e.g. @jordan.studio)"
                className="min-h-[42px] sm:min-h-0 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                required
              />
              <input
                type="text"
                value={newPostTitle}
                onChange={(e) => setNewPostTitle(e.target.value)}
                placeholder={
                  newMessageType === 'Direct Message'
                    ? 'DM subject or story trigger'
                    : 'Post title or reel topic'
                }
                className="min-h-[42px] sm:min-h-0 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                value={newCommentText}
                onChange={(e) => setNewCommentText(e.target.value)}
                placeholder={
                  newMessageType === 'Direct Message'
                    ? 'Paste incoming direct message text...'
                    : 'Paste incoming audience or brand comment...'
                }
                className="flex-1 min-h-[42px] sm:min-h-0 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                required
              />
              <button
                type="submit"
                className="min-h-[44px] sm:min-h-0 rounded-lg bg-slate-900 dark:bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-indigo-500 whitespace-nowrap shrink-0"
              >
                Add to Inbox
              </button>
            </div>
          </form>
        )}

        {error && (
          <div className="rounded-lg border border-red-200 dark:border-red-500/35 bg-red-50 dark:bg-red-500/15 px-3 py-2 text-xs text-red-700 dark:text-red-400">
            {error}
          </div>
        )}
      </section>

      {/* Channel, Platform, Intent & Search Filters */}
      <div className="space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900/90 overflow-x-auto">
            {(
              [
                { id: 'All', label: `All Channels (${commentCount + dmCount})` },
                { id: 'Comment', label: `Comments (${commentCount})` },
                { id: 'Direct Message', label: `Direct Messages (${dmCount})` },
              ] as Array<{ id: ChannelFilter; label: string }>
            ).map((ch) => (
              <button
                key={ch.id}
                type="button"
                onClick={() => setChannelFilter(ch.id)}
                className={`min-h-[38px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  channelFilter === ch.id
                    ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {ch.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-72">
            <Search className="h-3.5 w-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search handle, tone, or message..."
              className="w-full min-h-[40px] sm:min-h-0 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] pl-8 pr-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-slate-900/90 overflow-x-auto">
          {(['All', ...PLATFORMS] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPlatformFilter(p)}
              className={`min-h-[36px] sm:min-h-0 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                platformFilter === p
                  ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {p}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800/80 overflow-x-auto">
            {INBOX_FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setInboxFilter(f)}
                className={`min-h-[36px] sm:min-h-0 px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  inboxFilter === f
                    ? 'bg-white dark:bg-[#0D1424] text-slate-900 dark:text-slate-100 shadow-sm'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {f === 'BrandCollab'
                  ? 'Brand Collabs'
                  : f === 'SupportRequest'
                  ? 'Support'
                  : f}
              </button>
            ))}
          </div>

          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
            Showing {filteredComments.length} of {comments.length} items
          </p>
        </div>
      </div>

      {/* Unified Comments & Direct Messages Queue */}
      <div className="space-y-4">
        {filteredComments.length === 0 ? (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No comments or direct messages match this filter. Adjust filters or log a new incoming message above.
          </div>
        ) : (
          filteredComments.map((comment) => {
            const spec = PLATFORM_SPECS[comment.platform];
            const isLoadingThis = singleLoadingId === comment.id;
            const replyLength = comment.suggestedReply.length;
            const channelType: MessageChannelType =
              comment.messageType || 'Comment';

            return (
              <article
                key={comment.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-4 sm:p-5 space-y-4"
              >
                {/* Metadata Header (Zero-Pill Rule) */}
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-slate-100">
                      {channelType === 'Direct Message' ? (
                        <Mail className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                      ) : (
                        <MessageCircle className="h-3.5 w-3.5 text-slate-500 dark:text-slate-400" />
                      )}
                      <span>{comment.platform}</span>
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {channelType}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {comment.authorHandle}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="truncate max-w-[240px] sm:max-w-none">
                      {comment.postTitle}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{comment.receivedAt}</span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs tabular-nums">
                    {comment.detectedTone && (
                      <span className="text-slate-700 dark:text-slate-300 font-medium">
                        Tone: {comment.detectedTone}
                      </span>
                    )}
                    {comment.sentiment && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-slate-600 dark:text-slate-400">
                          {comment.sentiment}
                          {typeof comment.sentimentScore === 'number'
                            ? ` (${comment.sentimentScore > 0 ? `+${comment.sentimentScore}` : comment.sentimentScore})`
                            : ''}
                        </span>
                      </>
                    )}
                    {comment.intent && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="text-slate-700 dark:text-slate-300 font-medium">
                          {comment.intent}
                        </span>
                      </>
                    )}
                    {comment.urgency === 'High' && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        <span className="font-semibold text-amber-700 dark:text-amber-300">
                          High Priority
                        </span>
                      </>
                    )}
                    {comment.brandSafety && (
                      <>
                        <span aria-hidden="true" className="text-slate-300">
                          ·
                        </span>
                        {renderSafetyLabel(comment.brandSafety)}
                      </>
                    )}
                    <span aria-hidden="true" className="text-slate-300">
                      ·
                    </span>
                    <span className="font-semibold text-indigo-700 dark:text-indigo-300">
                      {comment.status}
                    </span>
                  </div>
                </div>

                {/* Original Comment / DM Body */}
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3.5 py-3 text-sm leading-relaxed text-slate-900 dark:text-slate-100">
                  {comment.commentText}
                </div>

                {comment.analysisSummary && (
                  <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      Tone &amp; Intent Audit:
                    </span>{' '}
                    {comment.analysisSummary}
                  </p>
                )}

                {/* Draft Reply Area */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <label
                      htmlFor={`reply-${comment.id}`}
                      className="font-medium text-slate-700 dark:text-slate-300"
                    >
                      Brand-Aligned {channelType} Response
                    </label>
                    <span className="font-mono tabular-nums whitespace-nowrap">
                      {replyLength} / {spec?.maxChars ?? 2200} chars
                    </span>
                  </div>

                  <textarea
                    id={`reply-${comment.id}`}
                    rows={2}
                    value={comment.suggestedReply}
                    onChange={(e) =>
                      updateField(comment.id, { suggestedReply: e.target.value })
                    }
                    placeholder={
                      comment.brandSafety === 'Escalate'
                        ? 'Flagged as spam/escalation — recommended to archive without replying.'
                        : 'Click Draft Response to generate a tone- and brand-aligned reply...'
                    }
                    className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3.5 py-2.5 text-sm text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
                  />
                </div>

                {/* Adaptive Action Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={isLoadingThis}
                    onClick={() => handleSingleAnalyze(comment)}
                    className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3.5 py-2 sm:py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 disabled:opacity-50 transition-colors"
                  >
                    {isLoadingThis ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="h-3.5 w-3.5" />
                    )}
                    <span>
                      {comment.suggestedReply ? 'Regenerate Response' : 'Analyze & Draft'}
                    </span>
                  </button>

                  <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={!comment.suggestedReply.trim()}
                      onClick={() => handleCopyAndApprove(comment)}
                      className="col-span-2 sm:col-span-1 min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 sm:py-1.5 text-xs font-medium text-white hover:bg-indigo-700 disabled:opacity-40 transition-colors whitespace-nowrap"
                    >
                      {copiedId === comment.id ? (
                        <Check className="h-3.5 w-3.5" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                      <span>
                        {copiedId === comment.id
                          ? 'Copied & Approved'
                          : 'Approve & Copy'}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => updateField(comment.id, { status: 'Replied' })}
                      className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 sm:py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap"
                    >
                      <SendHorizontal className="h-3.5 w-3.5" />
                      <span>Mark Replied</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => updateField(comment.id, { status: 'Archived' })}
                      className="min-h-[44px] sm:min-h-0 inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 sm:py-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-red-600 hover:bg-slate-50 dark:hover:bg-slate-800/80 transition-colors whitespace-nowrap"
                    >
                      <Archive className="h-3.5 w-3.5" />
                      <span>Archive</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </div>
  );
}
