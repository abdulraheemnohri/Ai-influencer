export type SocialPlatform =
  | 'Instagram'
  | 'TikTok'
  | 'YouTube'
  | 'X'
  | 'LinkedIn'
  | 'Facebook'
  | 'Threads'
  | 'Pinterest'
  | 'Snapchat'
  | 'Reddit';

export type ScreenViewMode = 'auto' | 'mobile' | 'tablet' | 'pc';

export type StudioTab =
  | 'dashboard'
  | 'strategy'
  | 'engagement'
  | 'scheduler'
  | 'workflows'
  | 'research'
  | 'media'
  | 'voice'
  | 'auth'
  | 'providers'
  | 'workspace'
  | 'litert'
  | 'server'
  | 'settings';

export interface PlatformSpec {
  id: SocialPlatform;
  maxChars: number;
  idealChars: string;
  tone: string;
  mediaRatio: string;
  mediaFormat: string;
  hashtagRule: string;
}

export const PLATFORMS: SocialPlatform[] = [
  'Instagram',
  'TikTok',
  'YouTube',
  'X',
  'LinkedIn',
  'Facebook',
  'Threads',
  'Pinterest',
  'Snapchat',
  'Reddit',
];

export const PLATFORM_SPECS: Record<SocialPlatform, PlatformSpec> = {
  Instagram: {
    id: 'Instagram',
    maxChars: 2200,
    idealChars: '125–450 chars (hook in first 125)',
    tone: 'Visual-first, warm storytelling, save/share CTA',
    mediaRatio: '4:5 portrait or 9:16 Reels',
    mediaFormat: 'Carousel (1080x1350) or 15–60s Reel',
    hashtagRule: '3–5 targeted niche tags',
  },
  TikTok: {
    id: 'TikTok',
    maxChars: 2200,
    idealChars: '80–200 chars + spoken hook',
    tone: 'Conversational, fast-paced, curiosity gap',
    mediaRatio: '9:16 vertical',
    mediaFormat: '15–60s vertical video + on-screen captions',
    hashtagRule: '3–4 trend + niche tags',
  },
  YouTube: {
    id: 'YouTube',
    maxChars: 5000,
    idealChars: '100 char title + 400–1200 char description',
    tone: 'Authoritative, structured chapters, searchable keywords',
    mediaRatio: '16:9 landscape or 9:16 Shorts',
    mediaFormat: '1280x720+ thumbnail & 1080p/4K video',
    hashtagRule: '2–3 topic tags above fold',
  },
  X: {
    id: 'X',
    maxChars: 280,
    idealChars: 'Thread of 3–6 posts (each <= 280 chars)',
    tone: 'Sharp, opinionated, high-signal numbered thread',
    mediaRatio: '16:9 or 1:1',
    mediaFormat: 'Crisp chart, screenshot, or 15–45s clip',
    hashtagRule: '0–1 inline tag max',
  },
  LinkedIn: {
    id: 'LinkedIn',
    maxChars: 3000,
    idealChars: '600–1,400 chars with line breaks',
    tone: 'Executive insight, lesson-driven, credible metrics',
    mediaRatio: '1:1, 4:5, or 1.91:1',
    mediaFormat: 'Document PDF carousel or editorial photo',
    hashtagRule: '3 industry tags at footer',
  },
  Facebook: {
    id: 'Facebook',
    maxChars: 63206,
    idealChars: '150–400 chars community prompt',
    tone: 'Relatable, discussion-oriented, shareable story',
    mediaRatio: '1:1 or 4:5 / 9:16 Reels',
    mediaFormat: 'Native video or multi-photo post',
    hashtagRule: '1–2 broad tags',
  },
  Threads: {
    id: 'Threads',
    maxChars: 500,
    idealChars: '140–380 chars conversational take',
    tone: 'Casual, candid, banter-friendly',
    mediaRatio: '3:4 or 1:1',
    mediaFormat: 'Candid photo, text card, or short clip',
    hashtagRule: '0–1 topic tag',
  },
  Pinterest: {
    id: 'Pinterest',
    maxChars: 500,
    idealChars: '100 char title + 200–400 char SEO description',
    tone: 'Aspirational, evergreen how-to, keyword-rich',
    mediaRatio: '2:3 vertical (1000x1500)',
    mediaFormat: 'High-contrast vertical Idea Pin or static Pin',
    hashtagRule: 'No hashtags — use natural keywords',
  },
  Snapchat: {
    id: 'Snapchat',
    maxChars: 250,
    idealChars: '40–120 chars overlay punchline',
    tone: 'Raw, behind-the-scenes, immediate IRL energy',
    mediaRatio: '9:16 full-screen vertical',
    mediaFormat: '5–30s vertical Spotlight or Story snap',
    hashtagRule: '1–2 Spotlight tags',
  },
  Reddit: {
    id: 'Reddit',
    maxChars: 40000,
    idealChars: '80 char descriptive title + transparent breakdown',
    tone: 'Zero-fluff, authentic, community-first, non-promotional',
    mediaRatio: '16:9 or 4:3',
    mediaFormat: 'Original workflow breakdown, chart, or demo clip',
    hashtagRule: 'No hashtags (follow subreddit flair)',
  },
};

export interface CampaignDraft {
  id: string;
  title: string;
  platform: SocialPlatform;
  hook: string;
  caption: string;
  hashtags: string[];
  scheduledDate: string;
  status: 'Draft' | 'Scheduled' | 'Published';
  createdAt: string;
}

export interface CreatorNote {
  id: string;
  title: string;
  body: string;
  platform: SocialPlatform;
  updatedAt: string;
}

export interface ChatTurn {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  groundingWeb?: Array<{ uri: string; title: string }>;
  groundingMaps?: Array<{
    uri: string;
    title: string;
    snippets?: string[];
  }>;
  timestamp: string;
}

export interface WorkspaceConfirmState {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
}

export type MessageChannelType = 'Comment' | 'Direct Message';

export type CommentSentiment =
  | 'Positive'
  | 'Neutral'
  | 'Constructive'
  | 'Negative';

export type CommentIntent =
  | 'Praise'
  | 'Question'
  | 'BrandCollab'
  | 'SupportRequest'
  | 'Feedback'
  | 'TrollOrSpam';

export interface SocialComment {
  id: string;
  platform: SocialPlatform;
  messageType?: MessageChannelType;
  authorHandle: string;
  postTitle: string;
  commentText: string;
  receivedAt: string;
  sentiment?: CommentSentiment;
  sentimentScore?: number;
  detectedTone?: string;
  intent?: CommentIntent;
  urgency?: 'High' | 'Normal' | 'Low';
  brandSafety?: 'Safe' | 'Caution' | 'Escalate';
  analysisSummary?: string;
  suggestedReply: string;
  status: 'Pending' | 'Approved' | 'Replied' | 'Archived';
  followerTier?: 'VIP / Verified' | 'Super Fan' | 'Brand Partner' | 'General Follower';
  matchedRule?: string;
}

export interface AdaptedPostVariant {
  platform: SocialPlatform;
  headline: string;
  content: string;
  threadParts?: string[];
  hashtags: string[];
  mediaSpec: string;
  toneSummary: string;
  bestTime: string;
}

export interface HashtagSuggestion {
  tag: string;
  category: 'Niche' | 'Discovery' | 'Brand';
  rationale: string;
}

export interface ScheduledPostDecision {
  ready: boolean;
  readyProb: number;
  tagFitScore: number;
  ctaChoice: string;
  confidence: number;
}

export interface ScheduledPost {
  id: string;
  platform: SocialPlatform;
  title: string;
  content: string;
  threadParts?: string[];
  hashtags: string[];
  suggestedHashtags?: HashtagSuggestion[];
  decisionCheck?: ScheduledPostDecision;
  mediaSpec: string;
  scheduledAt: string;
  status: 'Queued' | 'Ready' | 'Published';
  manualPublishState?: 'awaiting_creator' | 'opened' | 'confirmed' | 'skipped';
  manualPublishNotifiedAt?: string;
  manualPublishConfirmedAt?: string;
  optimalScore?: number;
  optimalWindowLabel?: string;
}

export type SchedulerCadence = 'prime' | 'balanced' | 'high';

export interface PeakTrafficSlot {
  platform: SocialPlatform;
  suggestedAt: string;
  displayWindow: string;
  trafficScore: number;
  peakHoursLabel: string;
  bestDays: string[];
  rationale: string;
}

export interface ScheduleOptimizationItem {
  postId: string;
  platform: SocialPlatform;
  title: string;
  currentScheduledAt: string;
  optimizedScheduledAt: string;
  currentTrafficScore: number;
  optimalTrafficScore: number;
  authStatus: AuthConnectionStatus;
  approvalMode: AuthApprovalMode;
  dailyCapUsed: number;
  dailyCapLimit: number;
  verdict:
    | 'Ready for Live Dispatch'
    | 'Awaiting Approval'
    | 'Blocked by Policy'
    | 'Rate Cap Deferred'
    | 'Already Published';
  stepNotes: string[];
}

export interface ScheduleOptimizationResult {
  ranAt: string;
  timezone: string;
  cadence: SchedulerCadence;
  stages: Array<{
    stage: string;
    status: 'passed' | 'attention' | 'blocked';
    detail: string;
  }>;
  optimalSlots: PeakTrafficSlot[];
  items: ScheduleOptimizationItem[];
  averageCurrentScore: number;
  averageOptimizedScore: number;
  readyToPublishCount: number;
  approvalHoldCount: number;
  blockedCount: number;
}

export interface ProjectControlConfig {
  workspaceName: string;
  creatorHandle: string;
  timezone: string;
  cadence: SchedulerCadence;
  autoFlagCollisions: boolean;
  requireDecisionGate: boolean;
  enforceDailyCaps: boolean;
  autoSuggestHashtags: boolean;
  compactMode: boolean;
  minReadinessScore: number;
}

export const DEFAULT_PROJECT_CONFIG: ProjectControlConfig = {
  workspaceName: 'PulseCraft',
  creatorHandle: '@pulsecraft.studio',
  timezone: 'America/Los_Angeles',
  cadence: 'balanced',
  autoFlagCollisions: true,
  requireDecisionGate: true,
  enforceDailyCaps: true,
  autoSuggestHashtags: false,
  compactMode: false,
  minReadinessScore: 70,
};

export interface ScheduleCollisionInfo {
  postId: string;
  platform: SocialPlatform;
  scheduledAt: string;
  isExactConflict: boolean;
  isTightSpacing: boolean;
  conflictCount: number;
  conflictingPostIds: string[];
  conflictingTitles: string[];
  minSpacingMinutes: number;
  suggestedStaggerAt: string;
  staggerReason: string;
}

export interface ScheduleCollisionReport {
  exactConflictCount: number;
  tightSpacingCount: number;
  totalAffectedPosts: number;
  byPostId: Record<string, ScheduleCollisionInfo>;
}

export interface PublishLogEntry {
  id: string;
  postId: string;
  platform: SocialPlatform;
  title: string;
  mode: 'live' | 'manual';
  outcome: 'Published' | 'Held for Approval' | 'Blocked' | 'Failed' | 'Skipped';
  detail: string;
  timestamp: string;
}

export interface TrendingTopic {
  id: string;
  platform: SocialPlatform;
  title: string;
  category: string;
  summary: string;
  suggestedHook: string;
  recommendedFormat: string;
  hashtags: string[];
  velocityScore: number;
  velocityLabel: string;
  sponsorSafe: boolean;
  safetyConfidence: number;
  contentAngle: string;
}

export type AuthApprovalMode =
  | 'Require Approval'
  | 'Auto-Queue'
  | 'Read-Only Monitor';

export type AuthConnectionStatus =
  | 'Connected (Direct)'
  | 'Connected (Webhook)'
  | 'Connected (Local Bridge)'
  | 'Connected (OAuth)'
  | 'Delegated Workspace'
  | 'Needs App Keys'
  | 'Revoked';

export type DirectConnectorMode =
  | 'local_bridge'
  | 'webhook'
  | 'direct_token'
  | 'oauth';

export interface PlatformAuthRecord {
  platform: SocialPlatform;
  status: AuthConnectionStatus;
  connectorMode?: DirectConnectorMode;
  webhookUrl?: string;
  accountHandle: string;
  scopes: string[];
  availableScopes?: string[];
  approvalMode: AuthApprovalMode;
  roleOwner: string;
  dailyPostCap?: number;
  hourlyReplyCap?: number;
  allowWorkflowPublish?: boolean;
  allowEngagementReplies?: boolean;
  oauthReadyOnServer?: boolean;
  lastVerifiedAt: string;
}

export type AiProviderId =
  | 'gemini-free'
  | 'gemini-pro'
  | 'openai'
  | 'anthropic'
  | 'groq'
  | 'openrouter'
  | 'mistral'
  | 'ollama-local';

export interface AiProviderInfo {
  id: AiProviderId;
  name: string;
  tier: 'Free Tier' | 'BYO Server Secret' | 'Paid Key' | 'Local Runtime';
  envVar: string;
  configured: boolean;
  defaultModel: string;
  models: Array<{ id: string; label: string; note: string }>;
  description: string;
}

export type WorkflowTrigger =
  | 'Campaign Brief'
  | 'Live Trend Signal'
  | 'Incoming Comment'
  | 'Scheduled Slot';

export type WorkflowAction =
  | 'Adapt & Queue to Scheduler'
  | 'Draft Reply in Engagement Inbox'
  | 'Generate Brand Pitch Brief';

export type WorkflowStepType = 'trigger' | 'gate' | 'ai' | 'action';

export interface WorkflowPipelineStep {
  id: string;
  type: WorkflowStepType;
  title: string;
  subtitle: string;
  iconKey: string;
  enabled: boolean;
  config: {
    triggerType?: WorkflowTrigger;
    gateType?: 'decision-1' | 'platform-auth' | 'brand-safety';
    providerId?: AiProviderId;
    modelId?: string;
    targetPlatforms?: SocialPlatform[];
    actionType?: WorkflowAction;
    thresholdScore?: number;
    customInstruction?: string;
  };
}

export interface WorkflowDefinition {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  trigger: WorkflowTrigger;
  providerId: AiProviderId;
  modelId: string;
  targetPlatforms: SocialPlatform[];
  requireDecisionGate: boolean;
  action: WorkflowAction;
  sampleInput: string;
  lastRunAt?: string;
  pipelineSteps?: WorkflowPipelineStep[];
}

export interface WorkflowRunStep {
  step: string;
  status: 'passed' | 'gated' | 'blocked';
  detail: string;
}

export interface WorkflowRunResult {
  workflowId: string;
  ranAt: string;
  providerUsed: string;
  decisionSummary: string;
  authSummary: string;
  steps: WorkflowRunStep[];
  outputPreview: string;
  generatedVariants?: AdaptedPostVariant[];
}

export const DEFAULT_PLATFORM_AUTHS: PlatformAuthRecord[] = [
  {
    platform: 'Instagram',
    status: 'Delegated Workspace',
    accountHandle: '@pulsecraft.studio',
    scopes: ['instagram_business_basic', 'instagram_business_content_publish', 'instagram_business_manage_comments'],
    availableScopes: ['instagram_business_basic', 'instagram_business_content_publish', 'instagram_business_manage_comments', 'instagram_business_manage_messages'],
    approvalMode: 'Require Approval',
    roleOwner: 'Creator Admin',
    dailyPostCap: 3,
    hourlyReplyCap: 25,
    allowWorkflowPublish: true,
    allowEngagementReplies: true,
    lastVerifiedAt: '2026-12-07',
  },
  {
    platform: 'TikTok',
    status: 'Delegated Workspace',
    accountHandle: '@pulsecraft.daily',
    scopes: ['user.info.basic', 'video.publish', 'comment.list'],
    availableScopes: ['user.info.basic', 'video.publish', 'video.upload', 'comment.list', 'research.data.basic'],
    approvalMode: 'Require Approval',
    roleOwner: 'Creator Admin',
    dailyPostCap: 4,
    hourlyReplyCap: 30,
    allowWorkflowPublish: true,
    allowEngagementReplies: true,
    lastVerifiedAt: '2026-12-07',
  },
  {
    platform: 'YouTube',
    status: 'Delegated Workspace',
    accountHandle: 'PulseCraft Studio',
    scopes: ['youtube.readonly', 'youtube.upload', 'youtube.force-ssl'],
    availableScopes: ['youtube.readonly', 'youtube.upload', 'youtube.force-ssl', 'yt-analytics.readonly'],
    approvalMode: 'Require Approval',
    roleOwner: 'Creator Admin',
    dailyPostCap: 2,
    hourlyReplyCap: 20,
    allowWorkflowPublish: true,
    allowEngagementReplies: true,
    lastVerifiedAt: '2026-12-07',
  },
  {
    platform: 'X',
    status: 'Delegated Workspace',
    accountHandle: '@pulsecraft_ai',
    scopes: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'],
    availableScopes: ['tweet.read', 'tweet.write', 'users.read', 'offline.access', 'dm.read'],
    approvalMode: 'Auto-Queue',
    roleOwner: 'Creator Admin',
    dailyPostCap: 8,
    hourlyReplyCap: 40,
    allowWorkflowPublish: true,
    allowEngagementReplies: true,
    lastVerifiedAt: '2026-12-07',
  },
  {
    platform: 'LinkedIn',
    status: 'Delegated Workspace',
    accountHandle: 'PulseCraft Editorial',
    scopes: ['openid', 'profile', 'w_member_social'],
    availableScopes: ['openid', 'profile', 'email', 'w_member_social', 'w_organization_social'],
    approvalMode: 'Require Approval',
    roleOwner: 'Creator Admin',
    dailyPostCap: 2,
    hourlyReplyCap: 15,
    allowWorkflowPublish: true,
    allowEngagementReplies: true,
    lastVerifiedAt: '2026-12-07',
  },
  {
    platform: 'Facebook',
    status: 'Needs App Keys',
    accountHandle: 'PulseCraft Page',
    scopes: ['pages_manage_posts', 'pages_read_engagement'],
    availableScopes: ['pages_show_list', 'pages_manage_posts', 'pages_read_engagement', 'pages_messaging'],
    approvalMode: 'Require Approval',
    roleOwner: 'Creator Admin',
    dailyPostCap: 3,
    hourlyReplyCap: 20,
    allowWorkflowPublish: true,
    allowEngagementReplies: true,
    lastVerifiedAt: '2026-12-07',
  },
  {
    platform: 'Threads',
    status: 'Needs App Keys',
    accountHandle: '@pulsecraft.studio',
    scopes: ['threads_basic', 'threads_content_publish'],
    availableScopes: ['threads_basic', 'threads_content_publish', 'threads_manage_replies', 'threads_manage_insights'],
    approvalMode: 'Auto-Queue',
    roleOwner: 'Creator Admin',
    dailyPostCap: 6,
    hourlyReplyCap: 30,
    allowWorkflowPublish: true,
    allowEngagementReplies: true,
    lastVerifiedAt: '2026-12-07',
  },
  {
    platform: 'Pinterest',
    status: 'Needs App Keys',
    accountHandle: 'pulsecraftboards',
    scopes: ['boards:read', 'pins:write'],
    availableScopes: ['user_accounts:read', 'boards:read', 'boards:write', 'pins:read', 'pins:write'],
    approvalMode: 'Auto-Queue',
    roleOwner: 'Creator Admin',
    dailyPostCap: 5,
    hourlyReplyCap: 10,
    allowWorkflowPublish: true,
    allowEngagementReplies: false,
    lastVerifiedAt: '2026-12-07',
  },
  {
    platform: 'Snapchat',
    status: 'Needs App Keys',
    accountHandle: 'pulsecraft.irl',
    scopes: ['snapchat-marketing-api'],
    availableScopes: ['snapchat-marketing-api', 'snapchat-profile-api'],
    approvalMode: 'Read-Only Monitor',
    roleOwner: 'Creator Admin',
    dailyPostCap: 3,
    hourlyReplyCap: 10,
    allowWorkflowPublish: false,
    allowEngagementReplies: false,
    lastVerifiedAt: '2026-12-07',
  },
  {
    platform: 'Reddit',
    status: 'Needs App Keys',
    accountHandle: 'u/pulsecraft_creator',
    scopes: ['identity', 'read', 'submit'],
    availableScopes: ['identity', 'read', 'submit', 'edit', 'privatemessages'],
    approvalMode: 'Require Approval',
    roleOwner: 'Creator Admin',
    dailyPostCap: 2,
    hourlyReplyCap: 15,
    allowWorkflowPublish: true,
    allowEngagementReplies: true,
    lastVerifiedAt: '2026-12-07',
  },
];

export const DEFAULT_WORKFLOWS: WorkflowDefinition[] = [
  {
    id: 'wf-1',
    name: 'Brief to Multi-Platform Launch Pipeline',
    description:
      'Transforms one campaign brief into platform-adapted copy, passes Gemini Decision 1 readiness & safety checks, and verifies platform authorization before queuing.',
    enabled: true,
    trigger: 'Campaign Brief',
    providerId: 'gemini-free',
    modelId: 'gemini-4-hydrogen',
    targetPlatforms: ['Instagram', 'X', 'LinkedIn'],
    requireDecisionGate: true,
    action: 'Adapt & Queue to Scheduler',
    sampleInput:
      'Zero-cost studio lighting breakdown: 1 north-facing window + $18 linen diffuser beat a $900 softbox rig on skin tones and cut setup time to 60 seconds.',
  },
  {
    id: 'wf-2',
    name: 'Comment Safety Gate & Voice Reply Pipeline',
    description:
      'Runs Decision 1 spam/brand-safety gate on incoming comments, drafts a voice-matched reply with the selected AI provider, and holds for approval based on platform policy.',
    enabled: true,
    trigger: 'Incoming Comment',
    providerId: 'gemini-free',
    modelId: 'gemini-3.1-flash-lite',
    targetPlatforms: ['Instagram', 'TikTok', 'YouTube'],
    requireDecisionGate: true,
    action: 'Draft Reply in Engagement Inbox',
    sampleInput:
      'Comment from @sam_shoots on Instagram: "Which wireless mic are you hiding on that collar? Audio sounds studio-grade."',
  },
  {
    id: 'wf-3',
    name: 'Trend Signal to Rapid Short-Form Pitch',
    description:
      'Converts a trending creator signal into a sponsor-safe angle and concise execution pitch routed through Decision 1 calibration.',
    enabled: true,
    trigger: 'Live Trend Signal',
    providerId: 'gemini-free',
    modelId: 'gemini-4-hydrogen',
    targetPlatforms: ['TikTok', 'YouTube', 'Instagram'],
    requireDecisionGate: true,
    action: 'Generate Brand Pitch Brief',
    sampleInput:
      'Trend: Creators ditching studio rentals for minimalist natural-light desk setups with compact pocket audio.',
  },
];

export const DEFAULT_COMMENTS: SocialComment[] = [
  {
    id: 'cmt-1',
    platform: 'Instagram',
    messageType: 'Comment',
    authorHandle: '@maya.visuals',
    postTitle: 'Creator Studio Desk Tour & Gear Breakdown',
    commentText:
      'That window key light looks unreal! What exact diffusion panel are you using next to the desk?',
    receivedAt: '12m ago',
    sentiment: 'Positive',
    sentimentScore: 88,
    detectedTone: 'Enthusiastic & Curious',
    intent: 'Question',
    urgency: 'Normal',
    brandSafety: 'Safe',
    analysisSummary: 'High-intent gear question from fellow creator; great opportunity for saveable reply.',
    suggestedReply:
      'Thank you Maya! It is just sheer linen diffusion clipped right onto the window frame—zero studio strobe needed during golden hour.',
    status: 'Pending',
  },
  {
    id: 'dm-1',
    platform: 'Instagram',
    messageType: 'Direct Message',
    authorHandle: '@lumina.partnerships',
    postTitle: 'DM Thread · Q1 Mirrorless Campaign Inquiry',
    commentText:
      'Hi! Loved your natural-light desk reel. We are launching a compact creator travel kit in January and have a $6,500 budget for 1 Reel + 3 Stories. Are you open to a Q1 brief this week?',
    receivedAt: '18m ago',
    sentiment: 'Positive',
    sentimentScore: 95,
    detectedTone: 'Professional & Eager',
    intent: 'BrandCollab',
    urgency: 'High',
    brandSafety: 'Safe',
    analysisSummary: 'Qualified paid Q1 brand sponsorship DM with explicit budget and deliverables.',
    suggestedReply:
      'Thanks so much for reaching out! That travel kit aligns cleanly with our Q1 filming workflow—let me know the best email for your brief and I will send over our availability and media kit today.',
    status: 'Pending',
  },
  {
    id: 'cmt-2',
    platform: 'X',
    messageType: 'Comment',
    authorHandle: '@brand_growth_hq',
    postTitle: '2026 Creator Workflow Thread',
    commentText:
      'Love this breakdown. We are launching a mirrorless travel mic next month—who is best to email for a Q1 sponsorship brief?',
    receivedAt: '34m ago',
    sentiment: 'Positive',
    sentimentScore: 92,
    detectedTone: 'Professional & Direct',
    intent: 'BrandCollab',
    urgency: 'High',
    brandSafety: 'Safe',
    analysisSummary: 'Inbound sponsorship lead asking for business contact.',
    suggestedReply:
      'Appreciate that! Send your Q1 brief and target timeline over to our partnerships inbox (or DM your email) and we will share our media kit.',
    status: 'Pending',
  },
  {
    id: 'dm-2',
    platform: 'TikTok',
    messageType: 'Direct Message',
    authorHandle: '@kyle_creates',
    postTitle: 'DM Thread · Audio Preset Help',
    commentText:
      'Hey, I bought the same lav mic from your video yesterday and it is clipping slightly on my phone—did you turn down gain in-app or inside the receiver?',
    receivedAt: '49m ago',
    sentiment: 'Neutral',
    sentimentScore: 28,
    detectedTone: 'Friendly & Troubleshooting',
    intent: 'SupportRequest',
    urgency: 'Normal',
    brandSafety: 'Safe',
    analysisSummary: 'Follower requesting direct technical setup guidance via DM after following a gear recommendation.',
    suggestedReply:
      'Hey Kyle! Drop the receiver output gain by -6dB first rather than in-app—that keeps the preamp clean before it hits your phone. Happy to check a quick test clip if it still peaks!',
    status: 'Pending',
  },
  {
    id: 'cmt-3',
    platform: 'TikTok',
    messageType: 'Comment',
    authorHandle: '@alex_builds',
    postTitle: '60-Second Capsule Skincare & Mic Check',
    commentText:
      'Audio sounded slightly hot on the intro transition compared to the rest of the clip, still super helpful though.',
    receivedAt: '1h ago',
    sentiment: 'Constructive',
    sentimentScore: 42,
    detectedTone: 'Constructive & Supportive',
    intent: 'Feedback',
    urgency: 'Normal',
    brandSafety: 'Safe',
    analysisSummary: 'Constructive audio-mix critique paired with positive reinforcement.',
    suggestedReply:
      'Good catch Alex! Pulled the intro transition down -4dB for tomorrow’s upload—appreciate the sharp ears.',
    status: 'Pending',
  },
  {
    id: 'cmt-4',
    platform: 'LinkedIn',
    messageType: 'Comment',
    authorHandle: 'David Chen · Head of Brand',
    postTitle: 'Why Creator Retainers Beat One-Off Posts',
    commentText:
      'Strong point on multi-touch attribution. Have you seen 3-month retainers outperform single Reels on CAC as well?',
    receivedAt: '2h ago',
    sentiment: 'Positive',
    sentimentScore: 80,
    detectedTone: 'Analytical & Executive',
    intent: 'Question',
    urgency: 'Normal',
    brandSafety: 'Safe',
    analysisSummary: 'Executive B2B question seeking concrete campaign ROI perspective.',
    suggestedReply:
      'Consistently yes, David—three touchpoints across 60 days typically lowers blended CAC by 25–35% because the third mention lands as genuine proof rather than an ad.',
    status: 'Pending',
  },
  {
    id: 'cmt-5',
    platform: 'YouTube',
    messageType: 'Comment',
    authorHandle: '@promo_bot_991',
    postTitle: 'Creator Studio Desk Tour & Gear Breakdown',
    commentText:
      'Nobody cares about expensive gear anymore click my profile for guaranteed 100k followers overnight!!',
    receivedAt: '3h ago',
    sentiment: 'Negative',
    sentimentScore: -78,
    detectedTone: 'Spammy & Promotional',
    intent: 'TrollOrSpam',
    urgency: 'Low',
    brandSafety: 'Escalate',
    analysisSummary: 'Automated spam/bot solicitation; do not engage publicly—archive or hide.',
    suggestedReply: '',
    status: 'Pending',
  },
];

export const DEFAULT_SCHEDULED_POSTS: ScheduledPost[] = [
  {
    id: 'sched-1',
    platform: 'Instagram',
    title: 'Window Light Desk Setup Carousel',
    content:
      'Stop buying expensive studio strobes until you test this one window angle.\n\nMoving my desk 45 degrees off the north window cut setup time from 25 minutes to zero—and skin tones look natural straight out of camera.\n\nSave this lighting map for your next shoot.',
    hashtags: ['#CreatorSetup', '#LightingTips', '#Filmmaking'],
    mediaSpec: '4:5 Carousel (1080x1350)',
    scheduledAt: '2026-12-09T11:30',
    status: 'Ready',
  },
  {
    id: 'sched-2',
    platform: 'X',
    title: 'Zero-Cost Creator Stack Thread',
    content:
      '1/3 We rebuilt our entire creator production stack using free Google tools and one north-facing window.\n\n2/3 Scripts & briefs live in Sheets, brand shoots sync to Calendar, and rough voice notes transcribe in real time before hitting edit.\n\n3/3 Full workflow breakdown below—reply with the step slowing your team down most.',
    threadParts: [
      '1/3 We rebuilt our entire creator production stack using free Google tools and one north-facing window.',
      '2/3 Scripts & briefs live in Sheets, brand shoots sync to Calendar, and rough voice notes transcribe in real time before hitting edit.',
      '3/3 Full workflow breakdown below—reply with the step slowing your team down most.',
    ],
    hashtags: ['#CreatorEconomy'],
    mediaSpec: '16:9 Studio Photo',
    scheduledAt: '2026-12-10T09:00',
    status: 'Queued',
  },
  {
    id: 'sched-3',
    platform: 'LinkedIn',
    title: 'How Creators Can Systematize Brand Retainers',
    content:
      'Most creators treat every sponsorship like a one-off sprint.\n\nWhen we shifted brand partners onto 90-day multi-platform retainers (YouTube integration + LinkedIn case study + 2 short-form cutdowns), two things happened:\n\n1. Production overhead dropped by 40% because assets were planned together.\n2. Brands renewed at 2.4x the rate because audience recall compounded across channels.\n\nHow are you packaging deliverables for Q1?',
    hashtags: ['#CreatorEconomy', '#BrandPartnerships', '#ContentStrategy'],
    mediaSpec: '1:1 Editorial Portrait',
    scheduledAt: '2026-12-11T08:30',
    status: 'Queued',
  },
];

export const DEFAULT_CAMPAIGNS: CampaignDraft[] = [
  {
    id: 'camp-1',
    title: 'Creator Studio Desk Tour & Gear Breakdown',
    platform: 'YouTube',
    hook: 'Stop buying expensive lighting until you fix this one window angle.',
    caption:
      'Full 2026 minimal creator desk breakdown — mirrorless rig, wireless mic workflow, and zero-clutter editing pipeline.',
    hashtags: ['#CreatorSetup', '#TechReview', '#Filmmaking'],
    scheduledDate: '2026-12-10',
    status: 'Scheduled',
    createdAt: '2026-12-07T10:00:00Z',
  },
  {
    id: 'camp-2',
    title: '60-Second Capsule Skincare & Mic Check',
    platform: 'TikTok',
    hook: 'POV: Your brand deal shoots in 20 minutes and you only pack three essentials.',
    caption:
      'Testing the Element Hydrate serum + wireless lav mic on location. Clean audio + skin prep in one take.',
    hashtags: ['#GRWM', '#CreatorLife', '#BrandCollab'],
    scheduledDate: '2026-12-12',
    status: 'Draft',
    createdAt: '2026-12-07T14:30:00Z',
  },
  {
    id: 'camp-3',
    title: 'Autumn Gallery Lookbook Carousel',
    platform: 'Instagram',
    hook: 'Five silhouettes built for 48 hours of fashion week meetings.',
    caption:
      'Monochrome wool tailoring paired with architectural light. Swipe for fit notes and brand tags.',
    hashtags: ['#EditorialStyle', '#Lookbook', '#CreatorEditorial'],
    scheduledDate: '2026-12-14',
    status: 'Draft',
    createdAt: '2026-12-07T18:15:00Z',
  },
];

export const DEFAULT_NOTES: CreatorNote[] = [
  {
    id: 'note-1',
    title: 'Q1 Sponsor Rate Card Benchmarks',
    body: 'Dedicated Reels integration: $3,800 base. YouTube 60s mid-roll + pinned link: $5,200. Usage rights (90d paid social): +35%.',
    platform: 'Instagram',
    updatedAt: '2026-12-07T09:00:00Z',
  },
  {
    id: 'note-2',
    title: 'Retention Hook Patterns That Converted',
    body: 'Pattern interrupt at 0:02 + visual proof on frame 1 boosted 3-second hold rate by 28% across TikTok tech reviews.',
    platform: 'TikTok',
    updatedAt: '2026-12-07T12:20:00Z',
  },
];
