import { NextRequest, NextResponse } from 'next/server';
import {
  PEAK_TRAFFIC_PATTERNS,
  simulatePostingSchedule,
  suggestOptimalPostingTimes,
} from '@/lib/schedule-engine';
import { getServerQueue } from '@/lib/server-store';
import {
  PLATFORMS,
  type PlatformAuthRecord,
  type ScheduledPost,
  type SchedulerCadence,
  type SocialPlatform,
} from '@/lib/studio-types';

export async function GET(req: NextRequest) {
  const startDate = req.nextUrl.searchParams.get('startDate') || '2026-12-09';
  const cadenceParam = req.nextUrl.searchParams.get('cadence');
  const cadence: SchedulerCadence =
    cadenceParam === 'prime' || cadenceParam === 'high' ? cadenceParam : 'balanced';

  const platformParam = req.nextUrl.searchParams.get('platform') as
    | SocialPlatform
    | null;
  const platforms =
    platformParam && PLATFORMS.includes(platformParam)
      ? [platformParam]
      : PLATFORMS;

  const optimalSlots = suggestOptimalPostingTimes({
    platforms,
    startDate,
    cadence,
    existingPosts: getServerQueue(),
  });

  return NextResponse.json({
    optimalSlots,
    patterns: PEAK_TRAFFIC_PATTERNS,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      posts?: ScheduledPost[];
      platformAuths?: PlatformAuthRecord[];
      timezone?: string;
      cadence?: SchedulerCadence;
      startDate?: string;
    };

    const posts =
      Array.isArray(body.posts) && body.posts.length > 0
        ? body.posts
        : getServerQueue();

    const cadence: SchedulerCadence =
      body.cadence === 'prime' || body.cadence === 'high'
        ? body.cadence
        : 'balanced';

    const simulation = simulatePostingSchedule({
      posts,
      platformAuths: body.platformAuths,
      timezone: body.timezone,
      cadence,
      startDate: body.startDate,
    });

    return NextResponse.json({ simulation });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Schedule simulation failed.',
      },
      { status: 400 }
    );
  }
}
