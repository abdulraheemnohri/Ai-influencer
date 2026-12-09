'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import { motion, AnimatePresence } from 'motion/react';
import {
  MessageSquareText,
  MessagesSquare,
  CalendarClock,
  Workflow,
  Search,
  Clapperboard,
  AudioWaveform,
  KeyRound,
  Cpu,
  FolderKanban,
  Menu,
  X,
  LayoutDashboard,
  LayoutGrid,
  ChevronDown,
  Terminal,
  Settings,
  SlidersHorizontal,
  Sun,
  Moon,
  Monitor,
  Smartphone,
  Tablet,
  AlertTriangle,
  Server,
} from 'lucide-react';
import LiteRtPanel from '@/components/LiteRtPanel';
import DashboardPanel from '@/components/DashboardPanel';
import StrategyCopilotPanel from '@/components/StrategyCopilotPanel';
import EngagementPanel from '@/components/EngagementPanel';
import SchedulerPanel from '@/components/SchedulerPanel';
import WorkflowsPanel from '@/components/WorkflowsPanel';
import ResearchMatchPanel from '@/components/ResearchMatchPanel';
import MediaStudioPanel from '@/components/MediaStudioPanel';
import VoiceAudioPanel from '@/components/VoiceAudioPanel';
import PlatformAuthPanel from '@/components/PlatformAuthPanel';
import AiProvidersPanel from '@/components/AiProvidersPanel';
import WorkspaceOpsPanel from '@/components/WorkspaceOpsPanel';
import SettingsPanel from '@/components/SettingsPanel';
import ServerControlCenter from '@/components/ServerControlCenter';
import ConfigurationDock from '@/components/ConfigurationDock';
import { detectScheduleCollisions } from '@/lib/schedule-engine';
import { STUDIO_IMAGES } from '@/lib/studio-assets';
import {
  DEFAULT_CAMPAIGNS,
  DEFAULT_COMMENTS,
  DEFAULT_NOTES,
  DEFAULT_PLATFORM_AUTHS,
  DEFAULT_PROJECT_CONFIG,
  DEFAULT_SCHEDULED_POSTS,
  DEFAULT_WORKFLOWS,
  PLATFORMS,
  type AdaptedPostVariant,
  type AiProviderId,
  type CampaignDraft,
  type CreatorNote,
  type PlatformAuthRecord,
  type ProjectControlConfig,
  type ScheduledPost,
  type ScreenViewMode,
  type SocialComment,
  type SocialPlatform,
  type StudioTab,
  type WorkflowDefinition,
} from '@/lib/studio-types';

const CAMPAIGNS_STORAGE_KEY = 'pulsecraft_campaigns_v1';
const NOTES_STORAGE_KEY = 'pulsecraft_notes_v1';
const COMMENTS_STORAGE_KEY = 'pulsecraft_comments_v1';
const SCHEDULE_STORAGE_KEY = 'pulsecraft_schedule_v1';
const VOICE_STORAGE_KEY = 'pulsecraft_voice_v1';
const WORKFLOWS_STORAGE_KEY = 'pulsecraft_workflows_v1';
const PROVIDER_STORAGE_KEY = 'pulsecraft_default_provider_v1';
const THEME_STORAGE_KEY = 'pulsecraft_theme_v1';
const PROJECT_CONFIG_STORAGE_KEY = 'pulsecraft_project_config_v1';

const NAV_ITEMS: Array<{
  id: StudioTab;
  label: string;
  shortLabel: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Home',
    icon: <LayoutDashboard className="h-4 w-4" />,
  },
  {
    id: 'strategy',
    label: 'Strategy Copilot',
    shortLabel: 'Copilot',
    icon: <MessageSquareText className="h-4 w-4" />,
  },
  {
    id: 'engagement',
    label: 'Comments & DMs',
    shortLabel: 'Inbox',
    icon: <MessagesSquare className="h-4 w-4" />,
  },
  {
    id: 'scheduler',
    label: 'Multi-Scheduler',
    shortLabel: 'Schedule',
    icon: <CalendarClock className="h-4 w-4" />,
  },
  {
    id: 'workflows',
    label: 'Workflows',
    shortLabel: 'Flows',
    icon: <Workflow className="h-4 w-4" />,
  },
  {
    id: 'research',
    label: 'Research & Match',
    shortLabel: 'Research',
    icon: <Search className="h-4 w-4" />,
  },
  {
    id: 'media',
    label: 'Visual Studio',
    shortLabel: 'Visuals',
    icon: <Clapperboard className="h-4 w-4" />,
  },
  {
    id: 'voice',
    label: 'Voice & Audio',
    shortLabel: 'Audio',
    icon: <AudioWaveform className="h-4 w-4" />,
  },
  {
    id: 'auth',
    label: 'Platform Connectors',
    shortLabel: 'Connectors',
    icon: <KeyRound className="h-4 w-4" />,
  },
  {
    id: 'providers',
    label: 'AI Providers',
    shortLabel: 'Providers',
    icon: <Cpu className="h-4 w-4" />,
  },
  {
    id: 'workspace',
    label: 'Workspace Ops',
    shortLabel: 'Workspace',
    icon: <FolderKanban className="h-4 w-4" />,
  },
  {
    id: 'litert',
    label: 'LiteRT-LM CLI',
    shortLabel: 'LiteRT',
    icon: <Terminal className="h-4 w-4" />,
  },
  {
    id: 'server',
    label: 'Server Control',
    shortLabel: 'Server',
    icon: <Server className="h-4 w-4" />,
  },
  {
    id: 'settings',
    label: 'Settings',
    shortLabel: 'Settings',
    icon: <Settings className="h-4 w-4" />,
  },
];

const ANDROID_PRIMARY_TABS: StudioTab[] = [
  'dashboard',
  'strategy',
  'engagement',
  'scheduler',
];

const TABLET_RAIL_TABS: StudioTab[] = [
  'dashboard',
  'strategy',
  'engagement',
  'scheduler',
  'workflows',
  'research',
  'media',
  'auth',
  'server',
  'settings',
];

export default function InfluencerStudioApp() {
  const [activeTab, setActiveTab] = useState<StudioTab>('dashboard');
  const [serverAdminToken, setServerAdminToken] = useState('');
  const [screenMode, setScreenMode] = useState<ScreenViewMode>('auto');
  const [platform, setPlatform] = useState<SocialPlatform>('Instagram');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [brandVoice, setBrandVoice] = useState(
    'Editorial, high-craft creator voice with concise storytelling'
  );
  const [campaigns, setCampaigns] =
    useState<CampaignDraft[]>(DEFAULT_CAMPAIGNS);
  const [notes, setNotes] = useState<CreatorNote[]>(DEFAULT_NOTES);
  const [comments, setComments] = useState<SocialComment[]>(DEFAULT_COMMENTS);
  const [scheduledPosts, setScheduledPosts] = useState<ScheduledPost[]>(
    DEFAULT_SCHEDULED_POSTS
  );
  const [platformAuths, setPlatformAuths] = useState<PlatformAuthRecord[]>(
    DEFAULT_PLATFORM_AUTHS
  );
  const [workflows, setWorkflows] =
    useState<WorkflowDefinition[]>(DEFAULT_WORKFLOWS);
  const [defaultProvider, setDefaultProvider] = useState<{
    providerId: AiProviderId;
    modelId: string;
  }>({ providerId: 'gemini-free', modelId: 'gemini-4-hydrogen' });
  const [projectConfig, setProjectConfig] = useState<ProjectControlConfig>(
    DEFAULT_PROJECT_CONFIG
  );
  const [mediaPromptSeed, setMediaPromptSeed] = useState<string>('');
  const [schedulerIdeaSeed, setSchedulerIdeaSeed] = useState<string>('');
  const [androidMenuOpen, setAndroidMenuOpen] = useState(false);
  const [configDockOpen, setConfigDockOpen] = useState(false);
  const [envBadge, setEnvBadge] = useState<string | null>(null);
  const [missingEnvCount, setMissingEnvCount] = useState<number>(0);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(async () => {
      try {
        const [authRes, settingsRes] = await Promise.all([
          fetch('/api/auth/platforms', { headers: serverAdminToken ? { Authorization: `Bearer ${serverAdminToken}` } : undefined }),
          fetch('/api/settings', { headers: serverAdminToken ? { Authorization: `Bearer ${serverAdminToken}` } : undefined }),
        ]);

        if (settingsRes.ok && active) {
          const sData = (await settingsRes.json()) as {
            config?: ProjectControlConfig;
          };
          if (sData.config) {
            setProjectConfig((prev) => ({ ...prev, ...sData.config }));
          }
        }

        if (!authRes.ok || !active) return;
        const data = (await authRes.json()) as {
          platforms?: Array<{
            clientIdConfigured?: boolean;
            clientSecretConfigured?: boolean;
          }>;
          aiProviderSecrets?: Array<{ envVar: string; configured?: boolean }>;
          platformAuths?: PlatformAuthRecord[];
        };
        if (active && Array.isArray(data.platformAuths)) setPlatformAuths(data.platformAuths);
        const oauthTotal = (data.platforms?.length || 0) * 2;
        const oauthReady =
          data.platforms?.reduce(
            (sum, p) =>
              sum +
              (p.clientIdConfigured ? 1 : 0) +
              (p.clientSecretConfigured ? 1 : 0),
            0
          ) || 0;
        const missingPlatformPairs =
          data.platforms?.filter(
            (p) => !p.clientIdConfigured || !p.clientSecretConfigured
          ).length || 0;

        const seenAi = new Set<string>();
        let aiTotal = 0;
        let aiReady = 0;
        let missingAiKeys = 0;
        for (const item of data.aiProviderSecrets || []) {
          if (seenAi.has(item.envVar)) continue;
          seenAi.add(item.envVar);
          aiTotal += 1;
          if (item.configured) aiReady += 1;
          else missingAiKeys += 1;
        }
        if (active && oauthTotal + aiTotal > 0) {
          setEnvBadge(`${oauthReady + aiReady}/${oauthTotal + aiTotal}`);
          setMissingEnvCount(missingPlatformPairs + missingAiKeys);
        }
      } catch {
        // ignore metadata check failure
      }
    });
    return () => {
      active = false;
    };
  }, [serverAdminToken]);

  useEffect(() => {
    let active = true;
    Promise.resolve().then(() => {
      if (!active) return;
      try {
        const savedTheme = localStorage.getItem(THEME_STORAGE_KEY);
        if (savedTheme === 'light' || savedTheme === 'dark') {
          setTheme(savedTheme);
          document.documentElement.classList.toggle('dark', savedTheme === 'dark');
        }
        const savedVoice = localStorage.getItem(VOICE_STORAGE_KEY);
        if (savedVoice && savedVoice.trim()) {
          setBrandVoice(savedVoice);
        }
        const savedCampaigns = localStorage.getItem(CAMPAIGNS_STORAGE_KEY);
        if (savedCampaigns) {
          const parsed = JSON.parse(savedCampaigns) as CampaignDraft[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setCampaigns(parsed);
          }
        }
        const savedNotes = localStorage.getItem(NOTES_STORAGE_KEY);
        if (savedNotes) {
          const parsed = JSON.parse(savedNotes) as CreatorNote[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setNotes(parsed);
          }
        }
        const savedComments = localStorage.getItem(COMMENTS_STORAGE_KEY);
        if (savedComments) {
          const parsed = JSON.parse(savedComments) as SocialComment[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            const hasAnyDm = parsed.some(
              (c) => c.messageType === 'Direct Message'
            );
            const enriched = parsed.map((c) => {
              const def = DEFAULT_COMMENTS.find((d) => d.id === c.id);
              return def
                ? {
                    ...def,
                    ...c,
                    messageType: c.messageType || def.messageType || 'Comment',
                  }
                : { ...c, messageType: c.messageType || 'Comment' };
            });
            if (!hasAnyDm) {
              const dmSeeds = DEFAULT_COMMENTS.filter(
                (d) =>
                  d.messageType === 'Direct Message' &&
                  !enriched.some((e) => e.id === d.id)
              );
              setComments([...dmSeeds, ...enriched]);
            } else {
              setComments(enriched);
            }
          }
        }
        const savedSchedule = localStorage.getItem(SCHEDULE_STORAGE_KEY);
        if (savedSchedule) {
          const parsed = JSON.parse(savedSchedule) as ScheduledPost[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setScheduledPosts(parsed);
          }
        }
        const savedWorkflows = localStorage.getItem(WORKFLOWS_STORAGE_KEY);
        if (savedWorkflows) {
          const parsed = JSON.parse(savedWorkflows) as WorkflowDefinition[];
          if (Array.isArray(parsed) && parsed.length > 0) {
            setWorkflows(parsed);
          }
        }
        const savedProvider = localStorage.getItem(PROVIDER_STORAGE_KEY);
        if (savedProvider) {
          const parsed = JSON.parse(savedProvider) as {
            providerId: AiProviderId;
            modelId: string;
          };
          if (parsed?.providerId && parsed?.modelId) {
            setDefaultProvider(parsed);
          }
        }
        const savedProjectConfig = localStorage.getItem(PROJECT_CONFIG_STORAGE_KEY);
        if (savedProjectConfig) {
          const parsed = JSON.parse(savedProjectConfig) as Partial<ProjectControlConfig>;
          if (parsed && typeof parsed === 'object') {
            setProjectConfig((prev) => ({ ...prev, ...parsed }));
          }
        }
      } catch {
        // ignore storage read errors
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const toggleTheme = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.classList.toggle('dark', next === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const persistVoice = (next: string) => {
    setBrandVoice(next);
    try {
      localStorage.setItem(VOICE_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const persistCampaigns = (next: CampaignDraft[]) => {
    setCampaigns(next);
    try {
      localStorage.setItem(CAMPAIGNS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const persistNotes = (next: CreatorNote[]) => {
    setNotes(next);
    try {
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const persistComments = (next: SocialComment[]) => {
    setComments(next);
    try {
      localStorage.setItem(COMMENTS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const persistScheduledPosts = (next: ScheduledPost[]) => {
    setScheduledPosts(next);
    try {
      localStorage.setItem(SCHEDULE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const persistPlatformAuths = (next: PlatformAuthRecord[]) => {
    setPlatformAuths(next);
    void fetch('/api/auth/platforms', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', ...(serverAdminToken ? { Authorization: `Bearer ${serverAdminToken}` } : {}) },
      body: JSON.stringify({ platformAuths: next }),
    }).then(async (response) => {
      if (!response.ok) throw new Error('Unable to persist platform policy settings.');
      const data = await response.json() as { platformAuths?: PlatformAuthRecord[] };
      if (Array.isArray(data.platformAuths)) setPlatformAuths(data.platformAuths);
    }).catch((error: unknown) => {
      console.error('[PulseCraft] Platform policy save failed:', error);
    });
  };

  const persistWorkflows = (next: WorkflowDefinition[]) => {
    setWorkflows(next);
    try {
      localStorage.setItem(WORKFLOWS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const persistDefaultProvider = (providerId: AiProviderId, modelId: string) => {
    const next = { providerId, modelId };
    setDefaultProvider(next);
    try {
      localStorage.setItem(PROVIDER_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const persistProjectConfig = (patch: Partial<ProjectControlConfig>) => {
    setProjectConfig((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PROJECT_CONFIG_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      void fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...(serverAdminToken ? { Authorization: `Bearer ${serverAdminToken}` } : {}) },
        body: JSON.stringify(next),
      }).catch(() => {});
      return next;
    });
  };

  const handleSyncServerState = async (): Promise<{
    ok: boolean;
    message: string;
  }> => {
    try {
      const [settingsRes, queueRes] = await Promise.all([
        fetch('/api/settings', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json', ...(serverAdminToken ? { Authorization: `Bearer ${serverAdminToken}` } : {}) },
          body: JSON.stringify(projectConfig),
        }),
        fetch('/api/scheduler/queue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(serverAdminToken ? { Authorization: `Bearer ${serverAdminToken}` } : {}) },
          body: JSON.stringify({ action: 'sync', posts: scheduledPosts }),
        }),
      ]);
      if (!settingsRes.ok || !queueRes.ok) {
        return {
          ok: false,
          message: 'Partial sync error: verify backend server availability.',
        };
      }
      return {
        ok: true,
        message: `Synced ${scheduledPosts.length} queue posts & project settings to server.`,
      };
    } catch {
      return { ok: false, message: 'Network error syncing workspace to server.' };
    }
  };

  const handleExportProjectBackup = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      version: 1,
      projectConfig,
      platform,
      theme,
      brandVoice,
      defaultProvider,
      campaigns,
      notes,
      comments,
      scheduledPosts,
      platformAuths,
      workflows,
    };
    const blob = new Blob([JSON.stringify(bundle, null, 2)], {
      type: 'application/json;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(projectConfig.workspaceName || 'pulsecraft')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')}-backup.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportProjectBackup = async (
    file: File
  ): Promise<{ ok: boolean; message: string }> => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false, message: 'Invalid backup JSON file.' };
      }

      if (parsed.projectConfig && typeof parsed.projectConfig === 'object') {
        persistProjectConfig(parsed.projectConfig as Partial<ProjectControlConfig>);
      }
      if (typeof parsed.brandVoice === 'string' && parsed.brandVoice.trim()) {
        persistVoice(parsed.brandVoice);
      }
      if (
        typeof parsed.platform === 'string' &&
        PLATFORMS.includes(parsed.platform as SocialPlatform)
      ) {
        setPlatform(parsed.platform as SocialPlatform);
      }
      if (Array.isArray(parsed.campaigns)) {
        persistCampaigns(parsed.campaigns as CampaignDraft[]);
      }
      if (Array.isArray(parsed.notes)) {
        persistNotes(parsed.notes as CreatorNote[]);
      }
      if (Array.isArray(parsed.comments)) {
        persistComments(parsed.comments as SocialComment[]);
      }
      if (Array.isArray(parsed.scheduledPosts)) {
        persistScheduledPosts(parsed.scheduledPosts as ScheduledPost[]);
        void fetch('/api/scheduler/queue', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(serverAdminToken ? { Authorization: `Bearer ${serverAdminToken}` } : {}) },
          body: JSON.stringify({
            action: 'sync',
            posts: parsed.scheduledPosts,
          }),
        }).catch(() => {});
      }
      if (Array.isArray(parsed.platformAuths)) {
        persistPlatformAuths(parsed.platformAuths as PlatformAuthRecord[]);
      }
      if (Array.isArray(parsed.workflows)) {
        persistWorkflows(parsed.workflows as WorkflowDefinition[]);
      }
      return { ok: true, message: 'Imported workspace backup successfully.' };
    } catch {
      return { ok: false, message: 'Failed to parse backup JSON file.' };
    }
  };

  const handleResetWorkspaceDefaults = async () => {
    setProjectConfig(DEFAULT_PROJECT_CONFIG);
    persistVoice(
      'Editorial, high-craft creator voice with concise storytelling'
    );
    persistCampaigns(DEFAULT_CAMPAIGNS);
    persistNotes(DEFAULT_NOTES);
    persistComments(DEFAULT_COMMENTS);
    persistScheduledPosts(DEFAULT_SCHEDULED_POSTS);
    persistPlatformAuths(DEFAULT_PLATFORM_AUTHS);
    persistWorkflows(DEFAULT_WORKFLOWS);
    persistDefaultProvider('gemini-free', 'gemini-4-hydrogen');
    try {
      localStorage.removeItem(PROJECT_CONFIG_STORAGE_KEY);
    } catch {
      // ignore
    }
    await Promise.all([
      fetch('/api/settings', { method: 'DELETE', headers: serverAdminToken ? { Authorization: `Bearer ${serverAdminToken}` } : undefined }).catch(() => {}),
      fetch('/api/scheduler/queue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(serverAdminToken ? { Authorization: `Bearer ${serverAdminToken}` } : {}) },
        body: JSON.stringify({ action: 'sync', posts: DEFAULT_SCHEDULED_POSTS }),
      }).catch(() => {}),
    ]);
  };

  const handleQueueGeneratedVariants = (variants: AdaptedPostVariant[]) => {
    const batch: ScheduledPost[] = variants.map((variant) => ({
      id: `sched-${crypto.randomUUID().slice(0, 8)}`,
      platform: variant.platform,
      title: variant.headline || `${variant.platform} Workflow Post`,
      content: variant.content,
      threadParts:
        variant.threadParts && variant.threadParts.length > 0
          ? variant.threadParts
          : undefined,
      hashtags: variant.hashtags || [],
      mediaSpec: variant.mediaSpec || 'Standard Media',
      scheduledAt: '2026-12-12T10:00',
      status: 'Queued',
    }));
    persistScheduledPosts([...batch, ...scheduledPosts]);
  };

  const activeNav = NAV_ITEMS.find((n) => n.id === activeTab)!;
  const pendingInboxCount = comments.filter((c) => c.status === 'Pending').length;
  const collisionSummary = useMemo(
    () => detectScheduleCollisions(scheduledPosts),
    [scheduledPosts]
  );
  const isOverflowTabActive = !ANDROID_PRIMARY_TABS.includes(activeTab);
  const isFramedPreview = screenMode === 'mobile' || screenMode === 'tablet';

  const screenSwitcherControl = (
    <div
      role="group"
      aria-label="Screen UI layout selector"
      className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/90 p-0.5"
    >
      {(
        [
          { id: 'auto', label: 'Auto', icon: <LayoutDashboard className="h-3.5 w-3.5" /> },
          { id: 'mobile', label: 'Mobile', icon: <Smartphone className="h-3.5 w-3.5" /> },
          { id: 'tablet', label: 'Tablet', icon: <Tablet className="h-3.5 w-3.5" /> },
          { id: 'pc', label: 'PC', icon: <Monitor className="h-3.5 w-3.5" /> },
        ] as Array<{ id: ScreenViewMode; label: string; icon: React.ReactNode }>
      ).map((item) => {
        const active = screenMode === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => setScreenMode(item.id)}
            className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
              active
                ? 'bg-white dark:bg-indigo-600 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {item.icon}
            <span>{item.label}</span>
          </button>
        );
      })}
    </div>
  );

  const desktopSidebar = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-[#0B1120]/90 backdrop-blur-xl border-r border-slate-200 dark:border-slate-800/80 p-5 overflow-y-auto">
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0 truncate">
            {projectConfig.workspaceName || 'PulseCraft'}
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'daylight' : 'dark'} theme`}
            className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5" />
            ) : (
              <Moon className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        <nav className="space-y-1" aria-label="Studio navigation">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-500/30'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-white border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  {item.icon}
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'engagement' && pendingInboxCount > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {pendingInboxCount}
                  </span>
                )}
                {item.id === 'settings' && envBadge && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-indigo-700 dark:text-indigo-300">
                    {missingEnvCount > 0 && (
                      <AlertTriangle className="h-3 w-3 text-amber-600 dark:text-amber-400" />
                    )}
                    <span>{envBadge}</span>
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800/80 space-y-2">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Target Platform (10)
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {PLATFORMS.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPlatform(p)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  platform === p
                    ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-400/60 dark:bg-indigo-500/15 dark:text-indigo-200'
                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="pt-4 mt-4 border-t border-slate-200 dark:border-slate-800/80 space-y-3 shrink-0">
        <button
          type="button"
          onClick={() => setConfigDockOpen(true)}
          className="w-full min-h-[38px] flex items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/75 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <span className="flex items-center gap-2 min-w-0">
            <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="truncate">Control Dock</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums shrink-0">
            {missingEnvCount > 0 && (
              <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-300 font-semibold">
                <AlertTriangle className="h-3 w-3" />
                <span>{missingEnvCount}</span>
              </span>
            )}
            {collisionSummary.exactConflictCount > 0 && (
              <span className="text-amber-600 dark:text-amber-300">
                {collisionSummary.exactConflictCount} conflict
              </span>
            )}
          </span>
        </button>

        <div className="flex items-center gap-3">
          <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
            <Image
              src={STUDIO_IMAGES.avatar}
              alt="Creator Lead profile portrait"
              fill
              sizes="36px"
              className="object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <div className="min-w-0">
            <p className="truncate text-xs font-semibold text-slate-900 dark:text-slate-100">
              {projectConfig.creatorHandle}
            </p>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {scheduledPosts.length} queued · {pendingInboxCount} inbox
            </p>
          </div>
        </div>
      </div>
    </div>
  );

  const studioShell = (
    <div
      className={
        screenMode === 'mobile'
          ? 'relative w-full max-w-[412px] h-[820px] max-h-[86vh] rounded-[28px] border border-slate-300 dark:border-slate-700/90 shadow-2xl overflow-hidden flex flex-col studio-canvas text-slate-900 dark:text-slate-100'
          : screenMode === 'tablet'
            ? 'relative w-full max-w-[840px] h-[840px] max-h-[88vh] rounded-2xl border border-slate-300 dark:border-slate-700/90 shadow-2xl overflow-hidden flex studio-canvas text-slate-900 dark:text-slate-100'
            : 'min-h-screen w-full flex studio-canvas text-slate-900 dark:text-slate-100 overflow-x-hidden'
      }
    >
      {/* Desktop & Ultrawide Sidebar */}
      {(screenMode === 'auto' || screenMode === 'pc') && (
        <aside
          className={
            screenMode === 'pc'
              ? 'block w-64 xl:w-68 shrink-0 sticky top-0 h-screen'
              : 'hidden lg:block w-64 xl:w-68 shrink-0 sticky top-0 h-screen'
          }
        >
          {desktopSidebar}
        </aside>
      )}

      {/* Tablet Adaptive Compact Navigation Rail */}
      {(screenMode === 'auto' || screenMode === 'tablet') && (
        <aside
          aria-label="Tablet quick navigation rail"
          className={
            screenMode === 'tablet'
              ? 'flex w-[76px] shrink-0 h-full flex-col items-center justify-between py-4 px-2 bg-white dark:bg-[#0B1120]/95 border-r border-slate-200 dark:border-slate-800/80 overflow-y-auto'
              : 'hidden md:flex lg:hidden w-[76px] shrink-0 sticky top-0 h-screen flex-col items-center justify-between py-4 px-2 bg-white dark:bg-[#0B1120]/95 border-r border-slate-200 dark:border-slate-800/80'
          }
        >
          <div className="flex flex-col items-center gap-1.5 w-full">
            <button
              type="button"
              onClick={() => setAndroidMenuOpen(true)}
              aria-label="Open full studio menu"
              className="min-h-[44px] w-full flex flex-col items-center justify-center gap-0.5 rounded-xl text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors mb-1"
            >
              <LayoutGrid className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span className="text-[10px] font-medium">All</span>
            </button>

            {TABLET_RAIL_TABS.map((tabId) => {
              const item = NAV_ITEMS.find((n) => n.id === tabId)!;
              const active = activeTab === tabId;
              return (
                <button
                  key={tabId}
                  type="button"
                  onClick={() => setActiveTab(tabId)}
                  className={`min-h-[44px] w-full flex flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 transition-colors ${
                    active
                      ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/60 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.icon}
                  <span className="text-[10px] font-medium leading-none truncate max-w-full">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col items-center gap-1.5 w-full">
            <button
              type="button"
              onClick={() => setConfigDockOpen(true)}
              aria-label="Open project configuration dock"
              className="min-h-[44px] w-full flex flex-col items-center justify-center gap-0.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <SlidersHorizontal className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <span className="text-[10px] font-medium leading-none">Dock</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'daylight' : 'dark'} theme`}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 text-slate-600 dark:text-slate-300 shrink-0"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" />
              ) : (
                <Moon className="h-4 w-4" />
              )}
            </button>
          </div>
        </aside>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col overflow-hidden">
        {/* Adaptive 3-Zone Top App Bar */}
        <header className="sticky top-0 z-30 h-12 md:h-14 shrink-0 bg-white/90 dark:bg-[#0B1120]/85 backdrop-blur-xl border-b border-slate-200 dark:border-slate-800/80 px-3 sm:px-6 lg:px-8 flex items-center justify-between gap-3 sm:gap-6">
          <div className="flex items-center gap-2 min-w-0">
            {(screenMode === 'auto' || screenMode === 'mobile') && (
              <button
                type="button"
                onClick={() => setAndroidMenuOpen(true)}
                className={`${
                  screenMode === 'mobile' ? 'flex' : 'md:hidden flex'
                } min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors`}
                aria-label="Open Android studio menu"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}

            <div className="flex items-center gap-1.5 sm:gap-2 text-xs text-slate-500 dark:text-slate-400 min-w-0 truncate">
              <span className="font-display font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap shrink-0">
                {projectConfig.workspaceName || 'PulseCraft'}
              </span>
              <span aria-hidden="true">/</span>
              <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                {activeNav.label}
              </span>
              {screenMode !== 'mobile' && (
                <>
                  <span className="hidden sm:inline" aria-hidden="true">
                    /
                  </span>
                  <span className="hidden sm:inline text-slate-700 dark:text-slate-200 font-medium whitespace-nowrap shrink-0">
                    {platform}
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Center Zone: Screen Layout Switcher on Desktop/PC */}
          {(screenMode === 'auto' || screenMode === 'pc') && (
            <div className="hidden lg:flex items-center justify-center">
              {screenSwitcherControl}
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0">
            {/* Mobile/Tablet Quick Platform Sheet Trigger */}
            {screenMode !== 'pc' && (
              <button
                type="button"
                onClick={() => setAndroidMenuOpen(true)}
                className={`${
                  isFramedPreview ? 'inline-flex' : 'lg:hidden inline-flex'
                } items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700/80 bg-slate-50 dark:bg-slate-900/90 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap shrink-0`}
              >
                <span>{platform}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
              </button>
            )}

            {/* Primary CTA on Tablet & PC */}
            {screenMode !== 'mobile' && (
              <button
                type="button"
                onClick={() =>
                  setActiveTab(
                    activeTab === 'dashboard' ? 'strategy' : 'dashboard'
                  )
                }
                className="hidden sm:inline-flex items-center rounded-lg bg-slate-900 dark:bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:hover:bg-indigo-500 transition-colors whitespace-nowrap shrink-0"
              >
                {activeTab === 'dashboard' ? 'Open Copilot' : 'Dashboard'}
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Workspace Body */}
        <main
          className={`flex-1 overflow-y-auto overflow-x-hidden w-full mx-auto ${
            screenMode === 'mobile'
              ? 'p-3 pb-20'
              : screenMode === 'tablet'
                ? 'p-4 sm:p-5'
                : 'p-3 sm:p-6 lg:p-8 2xl:px-10 pb-24 md:pb-8 max-w-[1680px]'
          }`}
        >
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeTab === 'dashboard' && (
                <DashboardPanel
                  platform={platform}
                  onChangePlatform={setPlatform}
                  brandVoice={brandVoice}
                  screenMode={screenMode}
                  onChangeScreenMode={setScreenMode}
                  onNavigateTab={setActiveTab}
                  comments={comments}
                  scheduledPosts={scheduledPosts}
                  campaigns={campaigns}
                  workflows={workflows}
                  platformAuths={platformAuths}
                  notes={notes}
                  defaultProvider={defaultProvider}
                  envBadge={envBadge}
                />
              )}

              {activeTab === 'strategy' && (
                <StrategyCopilotPanel
                  platform={platform}
                  campaigns={campaigns}
                  brandVoice={brandVoice}
                  onChangeBrandVoice={persistVoice}
                  onAddCampaign={(draft) =>
                    persistCampaigns([draft, ...campaigns])
                  }
                  onUpdateCampaignStatus={(id, status) =>
                    persistCampaigns(
                      campaigns.map((c) =>
                        c.id === id ? { ...c, status } : c
                      )
                    )
                  }
                  onDeleteCampaign={(id) =>
                    persistCampaigns(campaigns.filter((c) => c.id !== id))
                  }
                  onJumpToMedia={(prompt) => {
                    setMediaPromptSeed(prompt);
                    setActiveTab('media');
                  }}
                />
              )}

              {activeTab === 'engagement' && (
                <EngagementPanel
                  platform={platform}
                  comments={comments}
                  onUpdateComments={persistComments}
                  brandVoice={brandVoice}
                  onChangeBrandVoice={persistVoice}
                />
              )}

              {activeTab === 'scheduler' && (
                <SchedulerPanel
                  key={schedulerIdeaSeed || 'default'}
                  platform={platform}
                  scheduledPosts={scheduledPosts}
                  onUpdateScheduledPosts={persistScheduledPosts}
                  brandVoice={brandVoice}
                  initialIdea={schedulerIdeaSeed}
                  platformAuths={platformAuths}
                  adminToken={serverAdminToken}
                  onAdminTokenChange={setServerAdminToken}
                  projectConfig={projectConfig}
                  onJumpToWorkspace={() => setActiveTab('workspace')}
                  onJumpToAuth={() => setActiveTab('auth')}
                />
              )}

              {activeTab === 'workflows' && (
                <WorkflowsPanel
                  workflows={workflows}
                  onUpdateWorkflows={persistWorkflows}
                  platformAuths={platformAuths}
                  brandVoice={brandVoice}
                  defaultProviderId={defaultProvider.providerId}
                  defaultModelId={defaultProvider.modelId}
                  onQueueGeneratedVariants={handleQueueGeneratedVariants}
                />
              )}

              {activeTab === 'research' && (
                <ResearchMatchPanel
                  platform={platform}
                  onJumpToScheduler={(idea) => {
                    setSchedulerIdeaSeed(idea);
                    setActiveTab('scheduler');
                  }}
                />
              )}

              {activeTab === 'media' && (
                <MediaStudioPanel
                  key={mediaPromptSeed || 'default'}
                  platform={platform}
                  initialPrompt={mediaPromptSeed}
                />
              )}

              {activeTab === 'voice' && <VoiceAudioPanel platform={platform} adminToken={serverAdminToken} />}

              {activeTab === 'auth' && (
                <PlatformAuthPanel
                  platformAuths={platformAuths}
                  adminToken={serverAdminToken}
                  onAdminTokenChange={setServerAdminToken}
                  onUpdateAuths={persistPlatformAuths}
                />
              )}

              {activeTab === 'providers' && (
                <AiProvidersPanel
                  adminToken={serverAdminToken}
                  defaultProviderId={defaultProvider.providerId}
                  defaultModelId={defaultProvider.modelId}
                  onSelectDefaultProvider={persistDefaultProvider}
                />
              )}

              {activeTab === 'workspace' && (
                <WorkspaceOpsPanel
                  platform={platform}
                  notes={notes}
                  onAddNote={(note) => persistNotes([note, ...notes])}
                  onDeleteNote={(id) =>
                    persistNotes(notes.filter((n) => n.id !== id))
                  }
                />
              )}

              {activeTab === 'litert' && <LiteRtPanel />}

              {activeTab === 'server' && <ServerControlCenter adminToken={serverAdminToken} onAdminTokenChange={setServerAdminToken} />}

              {activeTab === 'settings' && (
                <SettingsPanel
                  adminToken={serverAdminToken}
                  platform={platform}
                  onChangePlatform={setPlatform}
                  brandVoice={brandVoice}
                  onChangeBrandVoice={persistVoice}
                  defaultProviderId={defaultProvider.providerId}
                  defaultModelId={defaultProvider.modelId}
                  onSelectDefaultProvider={persistDefaultProvider}
                  projectConfig={projectConfig}
                  onUpdateProjectConfig={persistProjectConfig}
                  onExportProjectBackup={handleExportProjectBackup}
                  onImportProjectBackup={handleImportProjectBackup}
                  onSyncServerState={handleSyncServerState}
                  onResetWorkspaceDefaults={handleResetWorkspaceDefaults}
                  platformAuths={platformAuths}
                  onJumpToTab={setActiveTab}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Android Material 3 Bottom Navigation Bar */}
      {(screenMode === 'auto' || screenMode === 'mobile') && (
        <nav
          aria-label="Android bottom navigation"
          className={`${
            screenMode === 'mobile'
              ? 'sticky bottom-0 inset-x-0 grid'
              : 'md:hidden fixed bottom-0 inset-x-0 grid'
          } z-40 h-[58px] shrink-0 pb-[env(safe-area-inset-bottom)] bg-white/95 dark:bg-[#0B1120]/95 backdrop-blur-xl border-t border-slate-200 dark:border-slate-800/80 grid-cols-5 items-center`}
        >
          {ANDROID_PRIMARY_TABS.map((tabId) => {
            const item = NAV_ITEMS.find((n) => n.id === tabId)!;
            const isActive = activeTab === tabId && !androidMenuOpen;
            return (
              <button
                key={tabId}
                type="button"
                onClick={() => {
                  setActiveTab(tabId);
                  setAndroidMenuOpen(false);
                }}
                className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors"
              >
                <span
                  className={`relative flex items-center justify-center rounded-full px-3.5 py-0.5 transition-colors ${
                    isActive
                      ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-200'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {item.icon}
                  {tabId === 'engagement' && pendingInboxCount > 0 && (
                    <span className="ml-1 text-[10px] font-mono font-semibold tabular-nums">
                      {pendingInboxCount}
                    </span>
                  )}
                </span>
                <span
                  className={`text-[10px] leading-none whitespace-nowrap ${
                    isActive
                      ? 'font-semibold text-indigo-700 dark:text-indigo-300'
                      : 'font-medium text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {item.shortLabel}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setAndroidMenuOpen((prev) => !prev)}
            aria-expanded={androidMenuOpen}
            className="min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-1 transition-colors"
          >
            <span
              className={`flex items-center justify-center rounded-full px-3.5 py-0.5 transition-colors ${
                androidMenuOpen || isOverflowTabActive
                  ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-500/25 dark:text-indigo-200'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="h-4 w-4" />
            </span>
            <span
              className={`text-[10px] leading-none whitespace-nowrap ${
                androidMenuOpen || isOverflowTabActive
                  ? 'font-semibold text-indigo-700 dark:text-indigo-300'
                  : 'font-medium text-slate-600 dark:text-slate-400'
              }`}
            >
              Menu
            </span>
          </button>
        </nav>
      )}

      {/* Android & Tablet Bottom Sheet Menu */}
      <AnimatePresence>
        {androidMenuOpen && screenMode !== 'pc' && (
          <div
            className={`${
              isFramedPreview ? 'absolute inset-0' : 'fixed inset-0 lg:hidden'
            } z-50 flex items-end justify-center`}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={() => setAndroidMenuOpen(false)}
              className={`${
                isFramedPreview ? 'absolute inset-0' : 'fixed inset-0'
              } bg-slate-950/60 backdrop-blur-[2px]`}
            />

            <motion.div
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              role="dialog"
              aria-modal="true"
              aria-label="Android Studio Navigation Menu"
              className="relative z-10 w-full max-w-2xl rounded-t-3xl bg-white dark:bg-[#0D1424] border-t border-slate-200 dark:border-slate-800 shadow-2xl max-h-[84vh] flex flex-col overflow-hidden"
            >
              {/* Drag Handle */}
              <div className="pt-3 pb-1 flex justify-center shrink-0">
                <div className="w-10 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700" />
              </div>

              {/* Sheet Header */}
              <div className="px-5 py-3 border-b border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800">
                    <Image
                      src={STUDIO_IMAGES.avatar}
                      alt="Creator Lead profile portrait"
                      fill
                      sizes="36px"
                      className="object-cover"
                      referrerPolicy="no-referrer"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                      PulseCraft Studio Menu
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                      {scheduledPosts.length} queued · {pendingInboxCount} inbox · {platform}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={toggleTheme}
                    aria-label={`Switch to ${theme === 'dark' ? 'daylight' : 'dark'} theme`}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    {theme === 'dark' ? (
                      <Sun className="h-4 w-4" />
                    ) : (
                      <Moon className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setAndroidMenuOpen(false)}
                    className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-full text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    aria-label="Close studio menu"
                  >
                    <X className="h-5 w-5" />
                  </button>
                </div>
              </div>

              {/* Scrollable Sheet Body */}
              <div className="p-5 space-y-6 overflow-y-auto">
                <button
                  type="button"
                  onClick={() => {
                    setAndroidMenuOpen(false);
                    setConfigDockOpen(true);
                  }}
                  className="w-full min-h-[46px] flex items-center justify-between gap-3 rounded-xl border border-indigo-200 dark:border-indigo-500/40 bg-indigo-50/70 dark:bg-indigo-500/15 px-4 py-2.5 text-left text-xs font-semibold text-indigo-800 dark:text-indigo-200"
                >
                  <span className="flex items-center gap-2.5">
                    <SlidersHorizontal className="h-4 w-4 shrink-0" />
                    <span>Open Configuration &amp; Setup Dock</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums">
                    {envBadge || 'Setup'}
                  </span>
                </button>

                <div className="space-y-2.5">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    All Studio Modules ({NAV_ITEMS.length})
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {NAV_ITEMS.map((item) => {
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            setAndroidMenuOpen(false);
                          }}
                          className={`min-h-[52px] flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-left text-xs font-medium transition-colors ${
                            active
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-800 dark:border-indigo-500/60 dark:bg-indigo-500/15 dark:text-indigo-200'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            {item.icon}
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.id === 'engagement' && pendingInboxCount > 0 && (
                            <span className="font-mono text-[11px] tabular-nums text-indigo-700 dark:text-indigo-300">
                              {pendingInboxCount}
                            </span>
                          )}
                          {item.id === 'settings' && envBadge && (
                            <span className="font-mono text-[11px] tabular-nums text-indigo-700 dark:text-indigo-300">
                              {envBadge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                  <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                    Active Social Platform (10)
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                    {PLATFORMS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => {
                          setPlatform(p);
                          setAndroidMenuOpen(false);
                        }}
                        className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                          platform === p
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500/60 dark:bg-indigo-500/15 dark:text-indigo-200'
                            : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
      {/* Desktop Floating Configuration Dock Launcher */}
      {screenMode !== 'mobile' && (
        <button
          type="button"
          onClick={() => setConfigDockOpen(true)}
          className="hidden lg:inline-flex fixed bottom-5 right-6 z-40 items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700/80 bg-white/95 dark:bg-[#0D1424]/95 backdrop-blur-md shadow-lg px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 hover:border-indigo-400 dark:hover:border-indigo-500 transition-colors"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>Configuration Dock</span>
          {missingEnvCount > 0 && (
            <span className="inline-flex items-center gap-1 font-mono text-[11px] tabular-nums text-amber-600 dark:text-amber-300 font-semibold">
              <AlertTriangle className="h-3 w-3" />
              <span>{missingEnvCount} keys</span>
            </span>
          )}
          {collisionSummary.exactConflictCount > 0 && (
            <span className="font-mono text-[11px] tabular-nums text-amber-600 dark:text-amber-300">
              · {collisionSummary.exactConflictCount} conflict
            </span>
          )}
        </button>
      )}

      <ConfigurationDock
        adminToken={serverAdminToken}
        open={configDockOpen}
        onClose={() => setConfigDockOpen(false)}
        theme={theme}
        onToggleTheme={toggleTheme}
        screenMode={screenMode}
        onChangeScreenMode={setScreenMode}
        platform={platform}
        onChangePlatform={setPlatform}
        brandVoice={brandVoice}
        onChangeBrandVoice={persistVoice}
        defaultProvider={defaultProvider}
        onSelectDefaultProvider={persistDefaultProvider}
        projectConfig={projectConfig}
        onUpdateProjectConfig={persistProjectConfig}
        onExportProjectBackup={handleExportProjectBackup}
        onImportProjectBackup={handleImportProjectBackup}
        onSyncServerState={handleSyncServerState}
        onResetWorkspaceDefaults={handleResetWorkspaceDefaults}
        platformAuths={platformAuths}
        scheduledCount={scheduledPosts.length}
        collisionCount={
          collisionSummary.exactConflictCount + collisionSummary.tightSpacingCount
        }
        onNavigateTab={setActiveTab}
      />
    </div>
  );

  if (isFramedPreview) {
    return (
      <div className="min-h-screen w-full studio-canvas text-slate-900 dark:text-slate-100 flex flex-col items-center px-3 py-4 sm:py-6">
        <div
          className={`w-full ${
            screenMode === 'mobile' ? 'max-w-[412px]' : 'max-w-[840px]'
          } flex flex-wrap items-center justify-between gap-2 mb-3`}
        >
          <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
            {screenMode === 'mobile'
              ? 'Mobile Android Screen · 412px'
              : 'Tablet Screen · 840px Navigation Rail'}
          </p>
          {screenSwitcherControl}
        </div>
        {studioShell}
      </div>
    );
  }

  return studioShell;
}
