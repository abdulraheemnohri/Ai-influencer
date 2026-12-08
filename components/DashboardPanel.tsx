'use client';

import React from 'react';
import Image from 'next/image';
import {
  ArrowRight,
  ArrowUpRight,
  CalendarClock,
  CheckCircle2,
  Cpu,
  Flame,
  FolderKanban,
  KeyRound,
  LayoutDashboard,
  MessageSquareText,
  MessagesSquare,
  Monitor,
  Settings,
  Smartphone,
  Sparkles,
  Tablet,
  Workflow,
  Clapperboard,
  AudioWaveform,
  Search,
} from 'lucide-react';
import { STUDIO_IMAGES } from '@/lib/studio-assets';
import {
  PLATFORMS,
  PLATFORM_SPECS,
  type AiProviderId,
  type CampaignDraft,
  type CreatorNote,
  type PlatformAuthRecord,
  type ScheduledPost,
  type ScreenViewMode,
  type SocialComment,
  type SocialPlatform,
  type StudioTab,
  type WorkflowDefinition,
} from '@/lib/studio-types';

interface DashboardPanelProps {
  platform: SocialPlatform;
  onChangePlatform: (platform: SocialPlatform) => void;
  brandVoice: string;
  screenMode: ScreenViewMode;
  onChangeScreenMode: (mode: ScreenViewMode) => void;
  onNavigateTab: (tab: StudioTab) => void;
  comments: SocialComment[];
  scheduledPosts: ScheduledPost[];
  campaigns: CampaignDraft[];
  workflows: WorkflowDefinition[];
  platformAuths: PlatformAuthRecord[];
  notes: CreatorNote[];
  defaultProvider: { providerId: AiProviderId; modelId: string };
  envBadge: string | null;
}

const SCREEN_MODES: Array<{
  id: ScreenViewMode;
  label: string;
  hint: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'auto',
    label: 'Auto',
    hint: 'Native screen fit',
    icon: <LayoutDashboard className="h-3.5 w-3.5" />,
  },
  {
    id: 'mobile',
    label: 'Mobile',
    hint: '412px Android UI',
    icon: <Smartphone className="h-3.5 w-3.5" />,
  },
  {
    id: 'tablet',
    label: 'Tablet',
    hint: '840px Rail UI',
    icon: <Tablet className="h-3.5 w-3.5" />,
  },
  {
    id: 'pc',
    label: 'PC',
    hint: 'Full Desktop UI',
    icon: <Monitor className="h-3.5 w-3.5" />,
  },
];

export default function DashboardPanel({
  platform,
  onChangePlatform,
  brandVoice,
  screenMode,
  onChangeScreenMode,
  onNavigateTab,
  comments,
  scheduledPosts,
  campaigns,
  workflows,
  platformAuths,
  notes,
  defaultProvider,
  envBadge,
}: DashboardPanelProps) {
  const isMobilePreview = screenMode === 'mobile';
  const isTabletPreview = screenMode === 'tablet';

  const pendingComments = comments.filter((c) => c.status === 'Pending');
  const dmCount = pendingComments.filter(
    (c) => c.messageType === 'Direct Message'
  ).length;
  const commentCount = pendingComments.length - dmCount;
  const highUrgencyCount = pendingComments.filter(
    (c) => c.urgency === 'High'
  ).length;

  const readyPostsCount = scheduledPosts.filter(
    (p) => p.status === 'Ready'
  ).length;
  const queuedPostsCount = scheduledPosts.filter(
    (p) => p.status === 'Queued'
  ).length;

  const connectedPlatformsCount = platformAuths.filter(
    (a) =>
      a.status === 'Connected (OAuth)' || a.status === 'Delegated Workspace'
  ).length;
  const oauthServerReadyCount = platformAuths.filter(
    (a) => a.oauthReadyOnServer
  ).length;

  const enabledWorkflowsCount = workflows.filter((w) => w.enabled).length;
  const activeSpec = PLATFORM_SPECS[platform];
  const activePlatformAuth = platformAuths.find(
    (a) => a.platform === platform
  );

  // Adaptive grid classes that respect both native CSS responsiveness AND forced Mobile/Tablet/PC screen mode
  const kpiGridClass = isMobilePreview
    ? 'grid grid-cols-2 gap-3'
    : isTabletPreview
      ? 'grid grid-cols-2 gap-4'
      : 'grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4';

  const bentoGridClass =
    isMobilePreview || isTabletPreview
      ? 'grid grid-cols-1 gap-5'
      : 'grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6';

  const leftColClass =
    isMobilePreview || isTabletPreview
      ? 'space-y-5'
      : 'lg:col-span-7 xl:col-span-8 space-y-5';

  const rightColClass =
    isMobilePreview || isTabletPreview
      ? 'space-y-5'
      : 'lg:col-span-5 xl:col-span-4 space-y-5';

  const platformMatrixGridClass = isMobilePreview
    ? 'grid grid-cols-2 gap-2'
    : isTabletPreview
      ? 'grid grid-cols-5 gap-2'
      : 'grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-2 gap-2';

  const quickModuleGridClass = isMobilePreview
    ? 'grid grid-cols-2 gap-2.5'
    : isTabletPreview
      ? 'grid grid-cols-3 gap-3'
      : 'grid grid-cols-2 gap-2.5';

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Modern Hero Command Header */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1424]">
        <div
          className={`grid ${
            isMobilePreview
              ? 'grid-cols-1'
              : 'grid-cols-1 xl:grid-cols-12'
          }`}
        >
          <div
            className={`${
              isMobilePreview ? 'p-4' : 'p-5 sm:p-6 xl:col-span-8'
            } flex flex-col justify-between gap-4`}
          >
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-indigo-600 dark:text-indigo-400">
                  PulseCraft Command · {platform} · {defaultProvider.modelId}
                </p>
                {envBadge && (
                  <button
                    type="button"
                    onClick={() => onNavigateTab('settings')}
                    className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-300 transition-colors"
                  >
                    Secrets {envBadge}
                  </button>
                )}
              </div>

              <h1
                className={`font-display font-bold tracking-tight text-slate-900 dark:text-slate-50 ${
                  isMobilePreview
                    ? 'text-xl leading-snug'
                    : 'text-2xl sm:text-3xl leading-tight'
                }`}
              >
                Creator Command Center
              </h1>

              <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl leading-relaxed">
                Voice profile: <span className="text-slate-900 dark:text-slate-100 font-medium">{brandVoice}</span>. Active spec for {platform}: {activeSpec.idealChars} ({activeSpec.mediaRatio}).
              </p>
            </div>

            {/* Primary Actions + Responsive Device Screen Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('strategy')}
                  className="min-h-[42px] inline-flex items-center gap-2 rounded-xl bg-slate-900 dark:bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Open Strategy Copilot</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('scheduler')}
                  className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/80 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <CalendarClock className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Schedule Post</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('research')}
                  className="min-h-[42px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/80 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
                >
                  <Flame className="h-3.5 w-3.5 text-amber-500" />
                  <span>Live Trends</span>
                </button>
              </div>

              {/* UI Screen Mode Switcher: Auto / Mobile / Tablet / PC */}
              <div
                role="group"
                aria-label="Preview UI screen layout"
                className="inline-flex items-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/90 p-1 self-start sm:self-auto"
              >
                {SCREEN_MODES.map((mode) => {
                  const active = screenMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onChangeScreenMode(mode.id)}
                      title={mode.hint}
                      className={`min-h-[34px] inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        active
                          ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {mode.icon}
                      <span>{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Editorial Studio Preview Card (hidden inside cramped 412px mobile layout to keep above-the-fold focused) */}
          {!isMobilePreview && (
            <div className="hidden xl:flex xl:col-span-4 relative min-h-[210px] border-l border-slate-200 dark:border-slate-800/90 bg-slate-950 overflow-hidden">
              <Image
                src={STUDIO_IMAGES.hero}
                alt="PulseCraft creator studio production desk"
                fill
                sizes="(max-width: 1280px) 100vw, 33vw"
                className="object-cover opacity-55"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/60 to-transparent" />
              <div className="relative z-10 mt-auto p-5 w-full space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-300">
                  <span>Active Channel</span>
                  <span className="font-mono text-indigo-300 tabular-nums">
                    {activePlatformAuth?.accountHandle || '@pulsecraft.studio'}
                  </span>
                </div>
                <p className="text-sm font-semibold text-white">
                  {platform} · {activeSpec.mediaFormat}
                </p>
                <p className="text-xs text-slate-300">
                  {activePlatformAuth?.status || 'Delegated Workspace'} · {activePlatformAuth?.approvalMode || 'Require Approval'}
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Real Workspace KPI Strip (Zero fake metrics, tabular-nums) */}
      <section aria-label="Workspace metrics overview" className={kpiGridClass}>
        <button
          type="button"
          onClick={() => onNavigateTab('engagement')}
          className="group text-left rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1424] p-4 hover:border-indigo-400 dark:hover:border-indigo-500/50 transition-colors"
        >
          <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Comments & DMs</span>
            <MessagesSquare className="h-4 w-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {pendingComments.length} pending
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
            {dmCount} DMs · {commentCount} comments · {highUrgencyCount} urgent
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('scheduler')}
          className="group text-left rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1424] p-4 hover:border-indigo-400 dark:hover:border-indigo-500/50 transition-colors"
        >
          <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Publishing Queue</span>
            <CalendarClock className="h-4 w-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {scheduledPosts.length} scheduled
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
            {readyPostsCount} ready · {queuedPostsCount} queued
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('auth')}
          className="group text-left rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1424] p-4 hover:border-indigo-400 dark:hover:border-indigo-500/50 transition-colors"
        >
          <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Platform Channels</span>
            <KeyRound className="h-4 w-4 text-sky-600 dark:text-sky-400 shrink-0" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {connectedPlatformsCount}/10 active
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
            {oauthServerReadyCount}/10 OAuth server keys ready
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('workflows')}
          className="group text-left rounded-xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1424] p-4 hover:border-indigo-400 dark:hover:border-indigo-500/50 transition-colors"
        >
          <div className="flex items-center justify-between gap-2 text-slate-500 dark:text-slate-400">
            <span className="text-xs font-medium">Workflows & Briefs</span>
            <Workflow className="h-4 w-4 text-violet-600 dark:text-violet-400 shrink-0" />
          </div>
          <p className="mt-2 font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
            {enabledWorkflowsCount}/{workflows.length} flows
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
            {campaigns.length} campaigns · {notes.length} workspace notes
          </p>
        </button>
      </section>

      {/* Main Adaptive 12-Column Bento Dashboard */}
      <div className={bentoGridClass}>
        {/* Primary Column: Priority Inbox + Upcoming Publishing Schedule */}
        <div className={leftColClass}>
          {/* Priority Comments & Direct Messages */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1424] overflow-hidden">
            <div className="px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Priority Comments & Direct Messages
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  AI tone & intent triage across incoming DMs and public threads
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('engagement')}
                className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 whitespace-nowrap shrink-0"
              >
                <span>Open Inbox</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
              {pendingComments.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  className="p-4 sm:px-5 flex flex-col gap-2 hover:bg-slate-50/80 dark:hover:bg-slate-900/40 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {item.authorHandle}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-600 dark:text-slate-300">
                        {item.platform}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={
                          item.messageType === 'Direct Message'
                            ? 'font-medium text-indigo-600 dark:text-indigo-400'
                            : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {item.messageType || 'Comment'}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {item.intent || 'Message'} · {item.urgency || 'Normal'} · {item.receivedAt}
                    </span>
                  </div>

                  <p className="text-sm text-slate-700 dark:text-slate-200 line-clamp-2">
                    {item.commentText}
                  </p>

                  {item.suggestedReply ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                      Draft reply ({item.detectedTone || 'Brand-aligned'}): {item.suggestedReply}
                    </p>
                  ) : (
                    <p className="text-xs text-amber-600 dark:text-amber-400">
                      Flagged {item.brandSafety || 'Caution'} · Review or archive in Inbox
                    </p>
                  )}
                </div>
              ))}

              {pendingComments.length === 0 && (
                <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
                  Inbox zero — all comments and DMs have been handled.
                </div>
              )}
            </div>
          </section>

          {/* Multi-Platform Publishing Schedule (Dense Table on Tablet/PC, Tap Rows on Mobile) */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1424] overflow-hidden">
            <div className="px-4 sm:px-5 py-4 border-b border-slate-200 dark:border-slate-800/80 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  Upcoming Multi-Platform Schedule
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Adapted copy, media ratio specs, and scheduled release windows
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('scheduler')}
                className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 whitespace-nowrap shrink-0"
              >
                <span>Manage Queue</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            {isMobilePreview ? (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                {scheduledPosts.slice(0, 5).map((post) => (
                  <button
                    key={post.id}
                    type="button"
                    onClick={() => onNavigateTab('scheduler')}
                    className="w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                        {post.platform}
                      </span>
                      <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                        {post.scheduledAt.replace('T', ' ')} · {post.status}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {post.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                      {post.mediaSpec} · {post.hashtags.slice(0, 3).join(' ')}
                    </p>
                  </button>
                ))}
              </div>
            ) : (
              <>
                {/* Mobile responsive cards even in Auto mode below md */}
                <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800/80">
                  {scheduledPosts.slice(0, 5).map((post) => (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => onNavigateTab('scheduler')}
                      className="w-full text-left p-4 hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                          {post.platform}
                        </span>
                        <span className="font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                          {post.scheduledAt.replace('T', ' ')} · {post.status}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {post.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {post.mediaSpec}
                      </p>
                    </button>
                  ))}
                </div>

                {/* High-Density Tablet & PC Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 dark:bg-slate-900/60 text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800/80">
                      <tr>
                        <th className="py-2.5 px-5 font-medium">Platform</th>
                        <th className="py-2.5 px-3 font-medium">Campaign / Post</th>
                        <th className="py-2.5 px-3 font-medium">Format Spec</th>
                        <th className="py-2.5 px-3 font-medium">Slot</th>
                        <th className="py-2.5 px-5 font-medium text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {scheduledPosts.slice(0, 5).map((post) => (
                        <tr
                          key={post.id}
                          onClick={() => onNavigateTab('scheduler')}
                          className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900/40 transition-colors"
                        >
                          <td className="py-3 px-5 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {post.platform}
                          </td>
                          <td className="py-3 px-3 text-slate-700 dark:text-slate-200 max-w-[240px] truncate">
                            {post.title}
                          </td>
                          <td className="py-3 px-3 text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            {post.mediaSpec}
                          </td>
                          <td className="py-3 px-3 font-mono text-slate-600 dark:text-slate-300 tabular-nums whitespace-nowrap">
                            {post.scheduledAt.replace('T', ' ')}
                          </td>
                          <td className="py-3 px-5 text-right font-medium whitespace-nowrap">
                            <span
                              className={
                                post.status === 'Ready'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : post.status === 'Published'
                                    ? 'text-indigo-600 dark:text-indigo-400'
                                    : 'text-slate-600 dark:text-slate-300'
                              }
                            >
                              {post.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        </div>

        {/* Secondary Column: All 10 Platforms Matrix + Workflows + Quick Studio Modules */}
        <div className={rightColClass}>
          {/* 10-Platform Channel Matrix */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1424] p-4 sm:p-5 space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                  10 Social Platforms
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Switch active studio platform or verify OAuth scopes
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('auth')}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 whitespace-nowrap shrink-0"
              >
                Auth Guide
              </button>
            </div>

            <div className={platformMatrixGridClass}>
              {PLATFORMS.map((p) => {
                const auth = platformAuths.find((a) => a.platform === p);
                const selected = platform === p;
                const ready =
                  auth?.status === 'Connected (OAuth)' ||
                  auth?.status === 'Delegated Workspace';
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => onChangePlatform(p)}
                    className={`min-h-[48px] flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                      selected
                        ? 'border-indigo-600 bg-indigo-50/90 dark:border-indigo-500/70 dark:bg-indigo-500/15'
                        : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 hover:bg-slate-100 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-semibold truncate ${
                          selected
                            ? 'text-indigo-700 dark:text-indigo-200'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {p}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {auth?.approvalMode || 'Require Approval'}
                      </p>
                    </div>
                    <CheckCircle2
                      className={`h-3.5 w-3.5 shrink-0 ${
                        ready
                          ? 'text-emerald-500 dark:text-emerald-400'
                          : 'text-slate-300 dark:text-slate-700'
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </section>

          {/* Active Automation Workflows */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1424] p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
                Agent Workflows
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('workflows')}
                className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 whitespace-nowrap shrink-0"
              >
                Run Flows
              </button>
            </div>

            <div className="space-y-2">
              {workflows.map((wf) => (
                <button
                  key={wf.id}
                  type="button"
                  onClick={() => onNavigateTab('workflows')}
                  className="w-full text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3 hover:border-indigo-400 dark:hover:border-indigo-500/50 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {wf.name}
                    </span>
                    <span
                      className={`text-[11px] font-mono shrink-0 ${
                        wf.enabled
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-400'
                      }`}
                    >
                      {wf.enabled ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {wf.trigger} · {wf.targetPlatforms.join(', ')}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {/* Studio Modules Launcher */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800/90 bg-white dark:bg-[#0D1424] p-4 sm:p-5 space-y-3">
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
              All Studio Modules
            </h2>
            <div className={quickModuleGridClass}>
              {[
                {
                  id: 'strategy' as StudioTab,
                  label: 'Strategy Copilot',
                  icon: <MessageSquareText className="h-4 w-4 text-indigo-500" />,
                },
                {
                  id: 'research' as StudioTab,
                  label: 'Research & Match',
                  icon: <Search className="h-4 w-4 text-amber-500" />,
                },
                {
                  id: 'media' as StudioTab,
                  label: 'Visual Studio',
                  icon: <Clapperboard className="h-4 w-4 text-rose-500" />,
                },
                {
                  id: 'voice' as StudioTab,
                  label: 'Voice & Audio',
                  icon: <AudioWaveform className="h-4 w-4 text-emerald-500" />,
                },
                {
                  id: 'providers' as StudioTab,
                  label: 'AI Providers',
                  icon: <Cpu className="h-4 w-4 text-sky-500" />,
                },
                {
                  id: 'workspace' as StudioTab,
                  label: 'Workspace Ops',
                  icon: <FolderKanban className="h-4 w-4 text-violet-500" />,
                },
                {
                  id: 'settings' as StudioTab,
                  label: 'Settings & Env',
                  icon: <Settings className="h-4 w-4 text-slate-500 dark:text-slate-300" />,
                },
              ].map((mod) => (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => onNavigateTab(mod.id)}
                  className="min-h-[44px] flex items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 px-3 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-indigo-400 dark:hover:border-indigo-500/50 transition-colors"
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {mod.icon}
                    <span className="truncate">{mod.label}</span>
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
