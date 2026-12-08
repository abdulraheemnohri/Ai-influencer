import {
  DEFAULT_PLATFORM_AUTHS,
  PLATFORMS,
  type PeakTrafficSlot,
  type PlatformAuthRecord,
  type ScheduleCollisionInfo,
  type ScheduleCollisionReport,
  type ScheduledPost,
  type SchedulerCadence,
  type ScheduleSimulationResult,
  type SimulatedScheduleItem,
  type SocialPlatform,
} from '@/lib/studio-types';

export interface PlatformPeakProfile {
  platform: SocialPlatform;
  primaryHour: number;
  primaryMinute: number;
  secondaryHour: number;
  secondaryMinute: number;
  peakHoursLabel: string;
  bestDays: string[];
  peakScore: number;
  minSpacingMinutes: number;
  rationale: string;
}

export const PEAK_TRAFFIC_PATTERNS: Record<SocialPlatform, PlatformPeakProfile> = {
  X: {
    platform: 'X',
    primaryHour: 9,
    primaryMinute: 0,
    secondaryHour: 12,
    secondaryMinute: 30,
    peakHoursLabel: '08:30–10:30 AM & 12:00–1:30 PM',
    bestDays: ['Tue', 'Wed', 'Thu'],
    peakScore: 93,
    minSpacingMinutes: 120,
    rationale: 'Morning commute and midday news cycles drive the highest reply & repost velocity.',
  },
  Instagram: {
    platform: 'Instagram',
    primaryHour: 11,
    primaryMinute: 30,
    secondaryHour: 19,
    secondaryMinute: 0,
    peakHoursLabel: '11:00 AM–1:00 PM & 6:30–8:30 PM',
    bestDays: ['Tue', 'Wed', 'Thu', 'Sun'],
    peakScore: 95,
    minSpacingMinutes: 240,
    rationale: 'Lunchtime Reels browsing and evening carousel saves maximize 24h watch-time signals.',
  },
  LinkedIn: {
    platform: 'LinkedIn',
    primaryHour: 8,
    primaryMinute: 30,
    secondaryHour: 12,
    secondaryMinute: 0,
    peakHoursLabel: '08:00–10:00 AM & 12:00–1:00 PM',
    bestDays: ['Tue', 'Wed', 'Thu'],
    peakScore: 94,
    minSpacingMinutes: 360,
    rationale: 'Pre-meeting B2B executive feed checks yield peak dwell time and thoughtful comments.',
  },
  TikTok: {
    platform: 'TikTok',
    primaryHour: 18,
    primaryMinute: 30,
    secondaryHour: 21,
    secondaryMinute: 0,
    peakHoursLabel: '06:00–10:00 PM',
    bestDays: ['Tue', 'Thu', 'Fri', 'Sun'],
    peakScore: 96,
    minSpacingMinutes: 180,
    rationale: 'Prime evening unwind sessions generate fastest initial 1-hour completion rates.',
  },
  YouTube: {
    platform: 'YouTube',
    primaryHour: 15,
    primaryMinute: 0,
    secondaryHour: 17,
    secondaryMinute: 30,
    peakHoursLabel: '02:30–05:30 PM',
    bestDays: ['Thu', 'Fri', 'Sat', 'Sun'],
    peakScore: 92,
    minSpacingMinutes: 480,
    rationale: 'Publishing mid-afternoon gives indexing time before evening living-room TV & desktop peaks.',
  },
  Facebook: {
    platform: 'Facebook',
    primaryHour: 13,
    primaryMinute: 0,
    secondaryHour: 19,
    secondaryMinute: 30,
    peakHoursLabel: '12:30–02:30 PM & 07:00–08:30 PM',
    bestDays: ['Wed', 'Thu', 'Fri'],
    peakScore: 86,
    minSpacingMinutes: 240,
    rationale: 'Midday community group checks and evening family sharing sustain steady click-throughs.',
  },
  Threads: {
    platform: 'Threads',
    primaryHour: 10,
    primaryMinute: 30,
    secondaryHour: 17,
    secondaryMinute: 0,
    peakHoursLabel: '10:00–11:30 AM & 05:00–07:00 PM',
    bestDays: ['Tue', 'Wed', 'Fri'],
    peakScore: 88,
    minSpacingMinutes: 150,
    rationale: 'Real-time banter peaks during mid-morning breaks and post-work scroll sessions.',
  },
  Pinterest: {
    platform: 'Pinterest',
    primaryHour: 20,
    primaryMinute: 30,
    secondaryHour: 14,
    secondaryMinute: 0,
    peakHoursLabel: '08:00–10:30 PM',
    bestDays: ['Fri', 'Sat', 'Sun'],
    peakScore: 89,
    minSpacingMinutes: 240,
    rationale: 'Evening project planning drives highest outbound saves and board curation.',
  },
  Snapchat: {
    platform: 'Snapchat',
    primaryHour: 16,
    primaryMinute: 30,
    secondaryHour: 21,
    secondaryMinute: 30,
    peakHoursLabel: '04:00–06:00 PM & 09:00–11:00 PM',
    bestDays: ['Thu', 'Fri', 'Sat'],
    peakScore: 85,
    minSpacingMinutes: 180,
    rationale: 'After-school and late-night IRL story viewing produce the highest Spotlight completions.',
  },
  Reddit: {
    platform: 'Reddit',
    primaryHour: 8,
    primaryMinute: 0,
    secondaryHour: 11,
    secondaryMinute: 0,
    peakHoursLabel: '07:30–10:30 AM',
    bestDays: ['Mon', 'Tue', 'Wed', 'Sat'],
    peakScore: 90,
    minSpacingMinutes: 480,
    rationale: 'Early-morning posts collect initial upvotes needed to hit Rising before midday traffic.',
  },
};

export function getPrimaryPeakWindowLabel(platform: SocialPlatform): string {
  const p = PEAK_TRAFFIC_PATTERNS[platform];
  const day = p.bestDays[0] || 'Tue';
  return `${day} ${formatHourMinute(p.primaryHour, p.primaryMinute)}`;
}

function formatHourMinute(hour: number, minute: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const h12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${period}`;
}

function formatIsoLocal(date: Date): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const min = String(date.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
}

function parseIsoParts(value: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value || '');
  if (!match) {
    return { year: 2026, month: 12, day: 10, hour: 10, minute: 0 };
  }
  return {
    year: Number(match[1]),
    month: Number(match[2]),
    day: Number(match[3]),
    hour: Number(match[4]),
    minute: Number(match[5]),
  };
}

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function scoreSlotTraffic(
  platform: SocialPlatform,
  scheduledAt: string
): number {
  const profile = PEAK_TRAFFIC_PATTERNS[platform];
  const parts = parseIsoParts(scheduledAt);
  const dt = new Date(Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute));
  const dayName = DAY_NAMES[dt.getUTCDay()];
  const totalMinutes = parts.hour * 60 + parts.minute;
  const primaryMinutes = profile.primaryHour * 60 + profile.primaryMinute;
  const secondaryMinutes = profile.secondaryHour * 60 + profile.secondaryMinute;

  const distPrimary = Math.abs(totalMinutes - primaryMinutes);
  const distSecondary = Math.abs(totalMinutes - secondaryMinutes);
  const closestDist = Math.min(distPrimary, distSecondary);

  // Decay gently as we move away from peak minutes
  const timePenalty = Math.min(34, Math.round(closestDist / 12));
  const dayBonus = profile.bestDays.includes(dayName) ? 0 : -6;
  return Math.max(42, Math.min(99, profile.peakScore - timePenalty + dayBonus));
}

export function suggestOptimalPostingTimes(params: {
  platforms?: SocialPlatform[];
  startDate?: string;
  cadence?: SchedulerCadence;
  existingPosts?: ScheduledPost[];
}): PeakTrafficSlot[] {
  const targetPlatforms =
    Array.isArray(params.platforms) && params.platforms.length > 0
      ? params.platforms.filter((p): p is SocialPlatform => PLATFORMS.includes(p))
      : PLATFORMS;

  const cadence = params.cadence || 'balanced';
  const baseDateStr = params.startDate?.slice(0, 10) || '2026-12-09';
  const baseParts = parseIsoParts(`${baseDateStr}T09:00`);
  const occupiedSlots = new Set(
    (params.existingPosts || []).map((p) => `${p.platform}:${p.scheduledAt}`)
  );

  return targetPlatforms.map((platform, idx) => {
    const profile = PEAK_TRAFFIC_PATTERNS[platform];
    const dayShift =
      cadence === 'high' ? Math.floor(idx / 3) : cadence === 'balanced' ? Math.floor(idx / 2) : idx % 4;
    const useSecondary = cadence === 'high' && idx % 2 === 1;
    const targetHour = useSecondary ? profile.secondaryHour : profile.primaryHour;
    const targetMinute = useSecondary ? profile.secondaryMinute : profile.primaryMinute;

    const candidate = new Date(
      Date.UTC(baseParts.year, baseParts.month - 1, baseParts.day + dayShift, targetHour, targetMinute)
    );

    // Avoid exact platform+timestamp collisions
    while (occupiedSlots.has(`${platform}:${formatIsoLocal(candidate)}`)) {
      candidate.setUTCDate(candidate.getUTCDate() + 1);
    }

    const suggestedAt = formatIsoLocal(candidate);
    const dayName = DAY_NAMES[candidate.getUTCDay()];
    const displayWindow = `${dayName} · ${formatHourMinute(
      candidate.getUTCHours(),
      candidate.getUTCMinutes()
    )}`;

    return {
      platform,
      suggestedAt,
      displayWindow,
      trafficScore: scoreSlotTraffic(platform, suggestedAt),
      peakHoursLabel: profile.peakHoursLabel,
      bestDays: profile.bestDays,
      rationale: profile.rationale,
    };
  });
}

export function simulatePostingSchedule(params: {
  posts: ScheduledPost[];
  platformAuths?: PlatformAuthRecord[];
  timezone?: string;
  cadence?: SchedulerCadence;
  startDate?: string;
}): ScheduleSimulationResult {
  const posts = Array.isArray(params.posts) ? params.posts : [];
  const auths =
    Array.isArray(params.platformAuths) && params.platformAuths.length > 0
      ? params.platformAuths
      : DEFAULT_PLATFORM_AUTHS;
  const timezone = params.timezone?.trim() || 'America/Los_Angeles';
  const cadence: SchedulerCadence = params.cadence || 'balanced';
  const startDate = params.startDate?.slice(0, 10) || '2026-12-09';

  // Sort chronologically first so rate caps and slot spacing simulate realistic queue execution
  const sortedPosts = [...posts].sort((a, b) =>
    (a.scheduledAt || '').localeCompare(b.scheduledAt || '')
  );

  const dailyPlatformCounts = new Map<string, number>();
  const lastAssignedByPlatform = new Map<SocialPlatform, number>();
  const startParts = parseIsoParts(`${startDate}T09:00`);

  const items: SimulatedScheduleItem[] = [];
  let readyToPublishCount = 0;
  let approvalHoldCount = 0;
  let blockedCount = 0;

  for (let idx = 0; idx < sortedPosts.length; idx += 1) {
    const post = sortedPosts[idx];
    const profile = PEAK_TRAFFIC_PATTERNS[post.platform];
    const auth =
      auths.find((a) => a.platform === post.platform) ||
      DEFAULT_PLATFORM_AUTHS.find((a) => a.platform === post.platform)!;

    // Pick conflict-free optimal slot respecting minimum platform spacing and daily rate caps
    let dayOffset = cadence === 'high' ? 0 : Math.floor(idx / 3);
    const useSecondary = cadence === 'high' && idx % 2 === 1;
    let optDate = new Date(
      Date.UTC(
        startParts.year,
        startParts.month - 1,
        startParts.day + dayOffset,
        useSecondary ? profile.secondaryHour : profile.primaryHour,
        useSecondary ? profile.secondaryMinute : profile.primaryMinute
      )
    );

    const prevTime = lastAssignedByPlatform.get(post.platform);
    if (prevTime !== undefined) {
      const diffMins = (optDate.getTime() - prevTime) / 60000;
      if (diffMins < profile.minSpacingMinutes) {
        dayOffset += 1;
        optDate = new Date(
          Date.UTC(
            startParts.year,
            startParts.month - 1,
            startParts.day + dayOffset,
            profile.primaryHour,
            profile.primaryMinute
          )
        );
      }
    }

    const optimizedScheduledAt = formatIsoLocal(optDate);
    lastAssignedByPlatform.set(post.platform, optDate.getTime());

    const dayKey = `${post.platform}:${(post.scheduledAt || optimizedScheduledAt).slice(0, 10)}`;
    const usedCount = (dailyPlatformCounts.get(dayKey) || 0) + 1;
    dailyPlatformCounts.set(dayKey, usedCount);
    const dailyCapLimit = auth.dailyPostCap ?? 4;

    const currentTrafficScore = scoreSlotTraffic(post.platform, post.scheduledAt);
    const optimalTrafficScore = scoreSlotTraffic(post.platform, optimizedScheduledAt);

    const stepNotes: string[] = [
      `Peak Curve: ${profile.peakHoursLabel} (${optimalTrafficScore}/100 traffic score)`,
    ];

    let verdict: SimulatedScheduleItem['verdict'];

    if (post.status === 'Published') {
      verdict = 'Already Published';
      stepNotes.push('Post already completed dispatch.');
    } else if (
      auth.status === 'Revoked' ||
      auth.allowWorkflowPublish === false ||
      auth.approvalMode === 'Read-Only Monitor'
    ) {
      verdict = 'Blocked by Policy';
      blockedCount += 1;
      stepNotes.push(
        `Policy Hold: ${auth.platform} is ${auth.status} (${auth.approvalMode}, publish=${
          auth.allowWorkflowPublish === false ? 'off' : 'on'
        }).`
      );
    } else if (usedCount > dailyCapLimit) {
      verdict = 'Rate Cap Deferred';
      approvalHoldCount += 1;
      stepNotes.push(
        `Rate Cap Reached: ${usedCount}/${dailyCapLimit} posts for ${auth.platform} on that date.`
      );
    } else if (auth.approvalMode === 'Require Approval' && post.status === 'Queued') {
      verdict = 'Awaiting Approval';
      approvalHoldCount += 1;
      stepNotes.push(
        `Approval Gate: Mark "Ready" or switch ${auth.platform} to Auto-Queue in Platform Auth.`
      );
    } else {
      verdict = 'Auto-Publish Ready';
      readyToPublishCount += 1;
      stepNotes.push(
        `Auth Verified (${auth.status} · ${auth.approvalMode} · ${usedCount}/${dailyCapLimit} daily cap).`
      );
    }

    items.push({
      postId: post.id,
      platform: post.platform,
      title: post.title,
      currentScheduledAt: post.scheduledAt,
      optimizedScheduledAt,
      currentTrafficScore,
      optimalTrafficScore,
      authStatus: auth.status,
      approvalMode: auth.approvalMode,
      dailyCapUsed: usedCount,
      dailyCapLimit,
      verdict,
      stepNotes,
    });
  }

  const optimalSlots = suggestOptimalPostingTimes({
    platforms: PLATFORMS,
    startDate,
    cadence,
    existingPosts: posts,
  });

  const avgCurrent =
    items.length > 0
      ? Math.round(items.reduce((sum, i) => sum + i.currentTrafficScore, 0) / items.length)
      : 0;
  const avgOptimized =
    items.length > 0
      ? Math.round(items.reduce((sum, i) => sum + i.optimalTrafficScore, 0) / items.length)
      : 0;

  const stages: ScheduleSimulationResult['stages'] = [
    {
      stage: '1. Queue Ingestion & Ordering',
      status: posts.length > 0 ? 'passed' : 'attention',
      detail: `${posts.length} post(s) sorted chronologically for ${timezone} (${cadence} cadence).`,
    },
    {
      stage: '2. Peak Traffic Slot Alignment',
      status: 'passed',
      detail: `Average traffic score rises from ${avgCurrent}/100 to ${avgOptimized}/100 (+${Math.max(
        0,
        avgOptimized - avgCurrent
      )} pts) when aligned to peak windows.`,
    },
    {
      stage: '3. Platform Auth & Rate-Cap Gate',
      status: blockedCount > 0 ? 'attention' : 'passed',
      detail: `${readyToPublishCount} ready for dispatch · ${approvalHoldCount} awaiting approval or cap · ${blockedCount} blocked by policy.`,
    },
    {
      stage: '4. Queue Dispatch Readiness',
      status: readyToPublishCount > 0 ? 'passed' : blockedCount > 0 ? 'blocked' : 'attention',
      detail:
        readyToPublishCount > 0
          ? `${readyToPublishCount} scheduled post(s) cleared for simulated or live queue execution.`
          : 'Promote queued posts to Ready or authorize blocked platforms to dispatch.',
    },
  ];

  return {
    ranAt: new Date().toISOString(),
    timezone,
    cadence,
    stages,
    optimalSlots,
    items,
    averageCurrentScore: avgCurrent,
    averageOptimizedScore: avgOptimized,
    readyToPublishCount,
    approvalHoldCount,
    blockedCount,
  };
}

function toUtcMs(isoMinute: string): number {
  const parts = parseIsoParts(isoMinute);
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
}

function isSlotClear(
  candidateMs: number,
  reservedMs: number[],
  minSpacingMinutes: number
): boolean {
  const minMs = minSpacingMinutes * 60000;
  return reservedMs.every((existing) => Math.abs(candidateMs - existing) >= minMs);
}

function findNextStaggeredSlot(
  platform: SocialPlatform,
  baseIso: string,
  reservedMs: number[]
): { suggestedAt: string; reason: string } {
  const profile = PEAK_TRAFFIC_PATTERNS[platform];
  const parts = parseIsoParts(baseIso);
  const baseMs = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);

  const sameDayCandidates = [
    Date.UTC(parts.year, parts.month - 1, parts.day, profile.secondaryHour, profile.secondaryMinute),
    Date.UTC(parts.year, parts.month - 1, parts.day, profile.primaryHour, profile.primaryMinute),
  ];

  for (const candMs of sameDayCandidates) {
    if (candMs > baseMs && isSlotClear(candMs, reservedMs, profile.minSpacingMinutes)) {
      const iso = formatIsoLocal(new Date(candMs));
      return {
        suggestedAt: iso,
        reason: `${profile.peakHoursLabel.split('&')[0].trim()} peak window (${Math.round(
          profile.minSpacingMinutes / 60
        )}h+ buffer)`,
      };
    }
  }

  let cursorMs = baseMs + profile.minSpacingMinutes * 60000;
  for (let attempt = 0; attempt < 24; attempt += 1) {
    const dt = new Date(cursorMs);
    const hour = dt.getUTCHours();
    if (hour >= 22 || hour < 7) {
      const nextDayOffset = hour >= 22 ? 1 : 0;
      const morningDt = new Date(
        Date.UTC(
          dt.getUTCFullYear(),
          dt.getUTCMonth(),
          dt.getUTCDate() + nextDayOffset,
          profile.primaryHour,
          profile.primaryMinute
        )
      );
      cursorMs = morningDt.getTime();
    }

    if (isSlotClear(cursorMs, reservedMs, profile.minSpacingMinutes)) {
      const iso = formatIsoLocal(new Date(cursorMs));
      return {
        suggestedAt: iso,
        reason: `Staggered +${Math.round(profile.minSpacingMinutes / 60)}h (${scoreSlotTraffic(
          platform,
          iso
        )}/100 peak fit)`,
      };
    }

    cursorMs += profile.minSpacingMinutes * 60000;
  }

  const fallbackIso = formatIsoLocal(new Date(baseMs + profile.minSpacingMinutes * 60000));
  return {
    suggestedAt: fallbackIso,
    reason: `Staggered +${profile.minSpacingMinutes}m buffer`,
  };
}

export function detectScheduleCollisions(posts: ScheduledPost[]): ScheduleCollisionReport {
  const byPostId: Record<string, ScheduleCollisionInfo> = {};
  const activePosts = posts.filter((p) => p.status !== 'Published');

  const byPlatform = new Map<SocialPlatform, ScheduledPost[]>();
  for (const post of activePosts) {
    const list = byPlatform.get(post.platform) || [];
    list.push(post);
    byPlatform.set(post.platform, list);
  }

  let exactConflictCount = 0;
  let tightSpacingCount = 0;

  for (const [platform, platformPosts] of byPlatform.entries()) {
    if (platformPosts.length < 2) continue;
    const profile = PEAK_TRAFFIC_PATTERNS[platform];

    const slotGroups = new Map<string, ScheduledPost[]>();
    for (const p of platformPosts) {
      const key = (p.scheduledAt || '').slice(0, 16);
      const group = slotGroups.get(key) || [];
      group.push(p);
      slotGroups.set(key, group);
    }

    const reservedMs: number[] = platformPosts.map((p) => toUtcMs(p.scheduledAt));

    for (const post of platformPosts) {
      const normKey = (post.scheduledAt || '').slice(0, 16);
      const exactPeers = (slotGroups.get(normKey) || []).filter((p) => p.id !== post.id);
      const postMs = toUtcMs(post.scheduledAt);

      const tightPeers = platformPosts.filter((p) => {
        if (p.id === post.id) return false;
        const peerKey = (p.scheduledAt || '').slice(0, 16);
        if (peerKey === normKey) return false;
        const diffMinutes = Math.abs(toUtcMs(p.scheduledAt) - postMs) / 60000;
        return diffMinutes < profile.minSpacingMinutes;
      });

      if (exactPeers.length === 0 && tightPeers.length === 0) continue;

      const isExactConflict = exactPeers.length > 0;
      const isTightSpacing = !isExactConflict && tightPeers.length > 0;
      if (isExactConflict) exactConflictCount += 1;
      else if (isTightSpacing) tightSpacingCount += 1;

      const { suggestedAt, reason } = findNextStaggeredSlot(
        platform,
        post.scheduledAt,
        reservedMs
      );
      reservedMs.push(toUtcMs(suggestedAt));

      const conflicting = isExactConflict ? exactPeers : tightPeers;
      byPostId[post.id] = {
        postId: post.id,
        platform,
        scheduledAt: post.scheduledAt,
        isExactConflict,
        isTightSpacing,
        conflictCount: conflicting.length,
        conflictingPostIds: conflicting.map((c) => c.id),
        conflictingTitles: conflicting.map((c) => c.title),
        minSpacingMinutes: profile.minSpacingMinutes,
        suggestedStaggerAt: suggestedAt,
        staggerReason: reason,
      };
    }
  }

  return {
    exactConflictCount,
    tightSpacingCount,
    totalAffectedPosts: Object.keys(byPostId).length,
    byPostId,
  };
}

export function autoStaggerScheduleConflicts(posts: ScheduledPost[]): {
  posts: ScheduledPost[];
  adjustedCount: number;
} {
  const reservedByPlatform = new Map<SocialPlatform, number[]>();
  let adjustedCount = 0;

  const updated = posts.map((post) => {
    if (post.status === 'Published') return post;
    const profile = PEAK_TRAFFIC_PATTERNS[post.platform];
    const reserved = reservedByPlatform.get(post.platform) || [];
    const currentMs = toUtcMs(post.scheduledAt);

    if (isSlotClear(currentMs, reserved, profile.minSpacingMinutes)) {
      reserved.push(currentMs);
      reservedByPlatform.set(post.platform, reserved);
      return post;
    }

    const { suggestedAt } = findNextStaggeredSlot(
      post.platform,
      post.scheduledAt,
      reserved
    );
    reserved.push(toUtcMs(suggestedAt));
    reservedByPlatform.set(post.platform, reserved);
    adjustedCount += 1;

    return {
      ...post,
      scheduledAt: suggestedAt,
      optimalScore: scoreSlotTraffic(post.platform, suggestedAt),
    };
  });

  return { posts: updated, adjustedCount };
}
