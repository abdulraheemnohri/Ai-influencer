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
  Bot,
  SlidersHorizontal,
  CheckSquare,
  Square,
  Layers,
  Zap,
  Trash2,
  X,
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

interface EngagementRule {
  id: string;
  name: string;
  enabled: boolean;
  sentimentTrigger: CommentSentiment | 'All';
  tierTrigger: SocialComment['followerTier'] | 'All';
  actionPrefix: string;
  autoApprove: boolean;
}

const DEFAULT_ENGAGEMENT_RULES: EngagementRule[] = [
  {
    id: 'rule-1',
    name: 'VIP & Verified Positive Boost',
    enabled: true,
    sentimentTrigger: 'Positive',
    tierTrigger: 'VIP / Verified',
    actionPrefix: 'Hey [Handle]! Absolute legend. Let us take this to DMs to collaborate further.',
    autoApprove: true,
  },
  {
    id: 'rule-2',
    name: 'Super Fan Warm Engagement',
    enabled: true,
    sentimentTrigger: 'Positive',
    tierTrigger: 'Super Fan',
    actionPrefix: 'Thanks for the constant support [Handle]! Means the world.',
    autoApprove: true,
  },
  {
    id: 'rule-3',
    name: 'Constructive Feedback Escalation',
    enabled: true,
    sentimentTrigger: 'Constructive',
    tierTrigger: 'All',
    actionPrefix: 'Really appreciate the honest breakdown [Handle], taking note for the next iteration.',
    autoApprove: false,
  },
];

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

const PRESET_INCOMING_MESSAGES = [
  {
    messageType: 'Direct Message' as MessageChannelType,
    platform: 'Instagram' as SocialPlatform,
    authorHandle: '@nexustech_official',
    postTitle: 'Partnership Inquiry / Q1 Gear Campaign',
    commentText:
      'Hey! Love your studio desk breakdown video. We are launching a wireless audio transmitter next month and would love to discuss a dedicated review sponsorship. What is the best email for your management team?',
    followerTier: 'VIP / Verified' as const,
  },
  {
    messageType: 'Comment' as MessageChannelType,
    platform: 'YouTube' as SocialPlatform,
    authorHandle: '@audiophile_dan',
    postTitle: 'Zero-Cost Studio Lighting Guide',
    commentText:
      'That window key light setup is genius. Which exact linen diffuser brand are you using on the frame to soften the shadows so cleanly?',
    followerTier: 'Super Fan' as const,
  },
  {
    messageType: 'Direct Message' as MessageChannelType,
    platform: 'X' as SocialPlatform,
    authorHandle: '@maya_designs',
    postTitle: 'Creator Gear Advice',
    commentText:
      'Hi! Quick question about your audio chain: do you run the mic directly into the camera preamp or through an external USB audio interface?',
    followerTier: 'General Follower' as const,
  },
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
  const [autoPilot, setAutoPilot] = useState<boolean>(true);

  // Engagement Rule Engine state
  const [rules, setRules] = useState<EngagementRule[]>(DEFAULT_ENGAGEMENT_RULES);
  const [showRuleEngine, setShowRuleEngine] = useState(false);

  // Batch Approval Modal state
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showBatchModal, setShowBatchModal] = useState(false);

  // Add incoming comment or direct message form
  const [showAddForm, setShowAddForm] = useState(false);
  const [newMessageType, setNewMessageType] =
    useState<MessageChannelType>('Direct Message');
  const [newPlatform, setNewPlatform] = useState<SocialPlatform>(platform);
  const [newAuthor, setNewAuthor] = useState('');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newCommentText, setNewCommentText] = useState('');
  const [newFollowerTier, setNewFollowerTier] = useState<SocialComment['followerTier']>('Super Fan');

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

        // Apply Rule Engine
        let finalReply = match.suggestedReply;
        let matchedRuleName: string | undefined;

        for (const rule of rules) {
          if (!rule.enabled) continue;
          const matchesSentiment =
            rule.sentimentTrigger === 'All' || rule.sentimentTrigger === match.sentiment;
          const matchesTier =
            rule.tierTrigger === 'All' || rule.tierTrigger === (c.followerTier || 'General Follower');

          if (matchesSentiment && matchesTier) {
            matchedRuleName = rule.name;
            if (rule.actionPrefix) {
              const personalizedPrefix = rule.actionPrefix.replace(
                /\[Handle\]/g,
                c.authorHandle
              );
              finalReply = `${personalizedPrefix} ${finalReply}`.trim();
            }
            break;
          }
        }

        const autoApprove =
          autoPilot &&
          match.brandSafety === 'Safe' &&
          match.urgency !== 'High' &&
          Boolean(finalReply.trim());

        return {
          ...c,
          detectedTone: match.detectedTone,
          sentiment: match.sentiment,
          sentimentScore: match.sentimentScore,
          intent: match.intent,
          urgency: match.urgency,
          brandSafety: match.brandSafety,
          analysisSummary: match.analysisSummary,
          suggestedReply: finalReply,
          matchedRule: matchedRuleName,
          status: autoApprove ? 'Approved' : c.status,
        };
      })
    );
  };

  const handleBatchAnalyze = async () => {
    setBatchLoading(true);
    try {
      await runEngagementAnalysis(pendingTargets);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Batch analysis failed.'
      );
    } finally {
      setBatchLoading(false);
    }
  };

  const handleSingleAnalyze = async (comment: SocialComment) => {
    setSingleLoadingId(comment.id);
    setError(null);
    try {
      await runEngagementAnalysis([comment]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Analysis failed for item.'
      );
    } finally {
      setSingleLoadingId(null);
    }
  };

  const handleCopyAndApprove = async (comment: SocialComment) => {
    if (!comment.suggestedReply.trim()) return;
    try {
      await navigator.clipboard.writeText(comment.suggestedReply);
      setCopiedId(comment.id);
      onUpdateComments(
        comments.map((c) =>
          c.id === comment.id ? { ...c, status: 'Approved' } : c
        )
      );
      setTimeout(() => setCopiedId(null), 2200);
    } catch {
      setError('Failed to copy to clipboard.');
    }
  };

  const handleAddCustomMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAuthor.trim() || !newCommentText.trim()) return;
    const newMsg: SocialComment = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      platform: newPlatform,
      messageType: newMessageType,
      authorHandle: newAuthor.trim(),
      postTitle: newPostTitle.trim() || 'Direct Inbox Message',
      commentText: newCommentText.trim(),
      receivedAt: 'Just now',
      status: 'Pending',
      suggestedReply: '',
      followerTier: newFollowerTier,
    };
    const nextList = [newMsg, ...comments];
    onUpdateComments(nextList);
    setNewAuthor('');
    setNewPostTitle('');
    setNewCommentText('');
    setShowAddForm(false);

    if (autoPilot) {
      runEngagementAnalysis([newMsg]).catch(() => {});
    }
  };

  const handleInjectPreset = (preset: typeof PRESET_INCOMING_MESSAGES[0]) => {
    const newMsg: SocialComment = {
      id: `msg-${crypto.randomUUID().slice(0, 8)}`,
      platform: preset.platform,
      messageType: preset.messageType,
      authorHandle: preset.authorHandle,
      postTitle: preset.postTitle,
      commentText: preset.commentText,
      receivedAt: 'Just now',
      status: 'Pending',
      suggestedReply: '',
      followerTier: preset.followerTier,
    };
    const nextList = [newMsg, ...comments];
    onUpdateComments(nextList);
    runEngagementAnalysis([newMsg]).catch(() => {});
  };

  const updateField = (id: string, patch: Partial<SocialComment>) => {
    onUpdateComments(
      comments.map((c) => (c.id === id ? { ...c, ...patch } : c))
    );
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSelectAllFiltered = () => {
    if (selectedIds.length === filteredComments.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredComments.map((c) => c.id));
    }
  };

  const executeBatchApproval = () => {
    if (selectedIds.length === 0) return;
    onUpdateComments(
      comments.map((c) =>
        selectedIds.includes(c.id) && c.suggestedReply.trim()
          ? { ...c, status: 'Replied' }
          : c
      )
    );
    setSelectedIds([]);
    setShowBatchModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Top Banner & Controls */}
      <section className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center justify-center h-8 w-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                <MessageCircle className="h-4 w-4" />
              </span>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-slate-100">
                Incoming Comments &amp; Direct Messages Monitor
              </h1>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              AI agent monitors social feedback, detects sentiment &amp; follower tier, triggers automated engagement rules, and executes batch approvals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setShowRuleEngine((v) => !v)}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-indigo-50 dark:bg-indigo-950/40 px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition-colors"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>Engagement Rules ({rules.filter((r) => r.enabled).length})</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoPilot((v) => !v)}
              className={`min-h-[38px] inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                autoPilot
                  ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
              }`}
            >
              <Bot className="h-4 w-4 text-emerald-500" />
              <span>AI Auto-Pilot: {autoPilot ? 'Active' : 'Manual'}</span>
            </button>

            <button
              type="button"
              onClick={handleBatchAnalyze}
              disabled={batchLoading || pendingTargets.length === 0}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors shadow-xs"
            >
              {batchLoading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing {pendingTargets.length} Items...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Batch Process Pending ({pendingTargets.length})</span>
                </>
              )}
            </button>

            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setShowBatchModal(true)}
                className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 transition-colors shadow-xs"
              >
                <Layers className="h-4 w-4" />
                <span>Batch Approve ({selectedIds.length})</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowAddForm((v) => !v)}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Simulate Message</span>
            </button>
          </div>
        </div>

        {/* Engagement Rule Engine Drawer */}
        {showRuleEngine && (
          <div className="rounded-xl border border-indigo-200 dark:border-indigo-500/40 bg-slate-50 dark:bg-slate-900/90 p-4 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-indigo-500" />
                <h3 className="font-bold text-slate-900 dark:text-slate-100">
                  Automated Engagement Rule Engine (Follower Tier &amp; Sentiment)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowRuleEngine(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5">
              {rules.map((rule, idx) => (
                <div
                  key={rule.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={rule.enabled}
                        onChange={(e) => {
                          const copy = [...rules];
                          copy[idx].enabled = e.target.checked;
                          setRules(copy);
                        }}
                        className="h-4 w-4 accent-indigo-600 rounded"
                      />
                      <span className="font-semibold text-slate-800 dark:text-slate-200">
                        {rule.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                        Tier: {rule.tierTrigger}
                      </span>
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                        Sentiment: {rule.sentimentTrigger}
                      </span>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={rule.actionPrefix}
                    onChange={(e) => {
                      const copy = [...rules];
                      copy[idx].actionPrefix = e.target.value;
                      setRules(copy);
                    }}
                    placeholder="Custom auto-reply prefix (use [Handle] for author)..."
                    className="w-full rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-xs text-slate-800 dark:text-slate-200"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Quick Simulator Preset Injectors */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-slate-600 dark:text-slate-400">
              Quick Test Injectors:
            </span>
            {PRESET_INCOMING_MESSAGES.map((preset, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleInjectPreset(preset)}
                className="min-h-[30px] inline-flex items-center gap-1 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-2.5 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:border-indigo-400 transition-colors"
              >
                <span>{preset.messageType === 'Direct Message' ? 'DM:' : 'Comment:'}</span>
                <span className="truncate max-w-[140px]">{preset.authorHandle}</span>
              </button>
            ))}
          </div>

          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            {commentCount} comments · {dmCount} DMs
          </span>
        </div>

        {/* Add Custom Message Modal / Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddCustomMessage}
            className="rounded-xl border border-indigo-200 dark:border-indigo-500/40 bg-indigo-50/50 dark:bg-indigo-950/20 p-4 space-y-3.5 text-xs"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-indigo-900 dark:text-indigo-200">
                Simulate Incoming Comment or Direct Message
              </h3>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <select
                aria-label="Channel Type"
                value={newMessageType}
                onChange={(e) =>
                  setNewMessageType(e.target.value as MessageChannelType)
                }
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <option value="Direct Message">Direct Message (DM)</option>
                <option value="Comment">Public Comment</option>
              </select>

              <select
                aria-label="Platform"
                value={newPlatform}
                onChange={(e) =>
                  setNewPlatform(e.target.value as SocialPlatform)
                }
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>

              <select
                aria-label="Follower Tier"
                value={newFollowerTier}
                onChange={(e) =>
                  setNewFollowerTier(e.target.value as SocialComment['followerTier'])
                }
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-200"
              >
                <option value="VIP / Verified">VIP / Verified Creator</option>
                <option value="Super Fan">Super Fan (Tier 1)</option>
                <option value="Brand Partner">Brand Partner</option>
                <option value="General Follower">General Follower</option>
              </select>

              <input
                type="text"
                value={newAuthor}
                onChange={(e) => setNewAuthor(e.target.value)}
                placeholder="Author Handle (e.g., @creator_fan)"
                className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
                required
              />
            </div>

            <input
              type="text"
              value={newPostTitle}
              onChange={(e) => setNewPostTitle(e.target.value)}
              placeholder="Post / Subject Title (e.g., Studio Setup & Lighting Breakdown)"
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />

            <textarea
              rows={2}
              value={newCommentText}
              onChange={(e) => setNewCommentText(e.target.value)}
              placeholder="Incoming message body..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-3 text-xs text-slate-900 dark:text-slate-100"
              required
            />

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="min-h-[34px] px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[34px] px-4 py-1.5 rounded-lg bg-indigo-600 text-xs font-semibold text-white hover:bg-indigo-500 shadow-xs"
              >
                Inject &amp; Analyze
              </button>
            </div>
          </form>
        )}

        {error && (
          <div className="rounded-lg border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/30 p-3 flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-300">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <p className="leading-relaxed">{error}</p>
          </div>
        )}

        {/* Filters & Search Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'Comment', 'Direct Message'] as ChannelFilter[]).map((ch) => (
              <button
                key={ch}
                type="button"
                onClick={() => setChannelFilter(ch)}
                className={`min-h-[32px] rounded-lg px-3 py-1 text-xs font-medium transition-colors ${
                  channelFilter === ch
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-xs'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {ch === 'All' ? 'All Channels' : ch === 'Comment' ? 'Comments' : 'Direct Messages'}
              </button>
            ))}

            <select
              aria-label="Platform filter"
              value={platformFilter}
              onChange={(e) => setPlatformFilter(e.target.value as 'All' | SocialPlatform)}
              className="min-h-[32px] rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              <option value="All">All Platforms (10)</option>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={handleSelectAllFiltered}
              className="min-h-[32px] inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-800 px-3 py-1 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              {selectedIds.length === filteredComments.length ? (
                <CheckSquare className="h-3.5 w-3.5 text-indigo-600" />
              ) : (
                <Square className="h-3.5 w-3.5 text-slate-400" />
              )}
              <span>Select All ({filteredComments.length})</span>
            </button>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search comments or handles..."
              className="w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 pl-9 pr-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        {/* Inbox Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {INBOX_FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setInboxFilter(f)}
              className={`min-h-[30px] rounded-lg px-3 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                inboxFilter === f
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </section>

      {/* Messages Feed */}
      <div className="space-y-4">
        {filteredComments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-12 text-center space-y-3">
            <div className="mx-auto inline-flex items-center justify-center h-10 w-10 rounded-full bg-indigo-500/10 text-indigo-500">
              <MessageCircle className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              No messages match this filter
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              Simulate an incoming comment or direct message above, or run batch analysis on pending items.
            </p>
          </div>
        ) : (
          filteredComments.map((comment) => {
            const channelType = comment.messageType || 'Comment';
            const spec = PLATFORM_SPECS[comment.platform];
            const isLoadingThis = singleLoadingId === comment.id;
            const replyLength = comment.suggestedReply.length;
            const isSelected = selectedIds.includes(comment.id);

            return (
              <article
                key={comment.id}
                className={`rounded-xl border transition-all p-5 space-y-4 shadow-xs ${
                  isSelected
                    ? 'border-indigo-500 bg-indigo-50/30 dark:bg-indigo-950/20 ring-1 ring-indigo-500/30'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424]'
                }`}
              >
                {/* Header Meta */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => toggleSelectId(comment.id)}
                      className="text-slate-400 hover:text-indigo-600 transition-colors shrink-0"
                    >
                      {isSelected ? (
                        <CheckSquare className="h-4 w-4 text-indigo-600" />
                      ) : (
                        <Square className="h-4 w-4" />
                      )}
                    </button>

                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-500/20">
                      {channelType === 'Direct Message' ? (
                        <Mail className="h-3 w-3" />
                      ) : (
                        <MessageCircle className="h-3 w-3" />
                      )}
                      <span>{comment.platform} {channelType}</span>
                    </span>

                    <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                      {comment.authorHandle}
                    </span>

                    {comment.followerTier && (
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300 font-semibold border border-amber-500/20">
                        {comment.followerTier}
                      </span>
                    )}

                    <span className="text-xs text-slate-400">·</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-xs">
                      {comment.postTitle}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-slate-400 tabular-nums">
                      {comment.receivedAt}
                    </span>

                    {comment.matchedRule && (
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-purple-500/10 text-purple-700 dark:text-purple-300 font-semibold border border-purple-500/20">
                        Rule: {comment.matchedRule}
                      </span>
                    )}

                    {comment.brandSafety && (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold border ${
                          comment.brandSafety === 'Safe'
                            ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20'
                            : comment.brandSafety === 'Caution'
                            ? 'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20'
                            : 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border-rose-500/20'
                        }`}
                      >
                        {comment.brandSafety === 'Safe' ? (
                          <ShieldCheck className="h-3 w-3" />
                        ) : (
                          <ShieldAlert className="h-3 w-3" />
                        )}
                        <span>{comment.brandSafety}</span>
                      </span>
                    )}

                    <span className="font-semibold text-xs text-indigo-600 dark:text-indigo-400">
                      {comment.status}
                    </span>
                  </div>
                </div>

                {/* Original Message Body */}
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

      {/* Batch Approval Modal */}
      {showBatchModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
        >
          <div className="max-w-2xl w-full rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0D1424] p-6 space-y-5 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
              <div className="space-y-0.5">
                <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                  <Layers className="h-4 w-4 text-indigo-600" />
                  <span>Batch Review &amp; Execute AI Replies ({selectedIds.length} items)</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Review generated responses before simultaneous multi-channel execution.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3 overflow-y-auto flex-1 pr-1">
              {selectedIds.map((id) => {
                const item = comments.find((c) => c.id === id);
                if (!item) return null;
                return (
                  <div
                    key={id}
                    className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-3.5 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                        {item.platform} {item.messageType || 'Comment'} · {item.authorHandle}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400">
                        {item.followerTier || 'General'}
                      </span>
                    </div>

                    <p className="text-slate-700 dark:text-slate-300 italic">
                      &ldquo;{item.commentText}&rdquo;
                    </p>

                    <div className="rounded-lg border border-indigo-200 dark:border-indigo-500/30 bg-white dark:bg-[#070B14] p-2.5 text-slate-900 dark:text-slate-100 font-medium">
                      {item.suggestedReply || 'No reply generated yet.'}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowBatchModal(false)}
                className="min-h-[38px] px-4 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={executeBatchApproval}
                className="min-h-[38px] px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition-colors shadow-xs flex items-center gap-1.5"
              >
                <Check className="h-4 w-4" />
                <span>Execute Batch Approval ({selectedIds.length})</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
