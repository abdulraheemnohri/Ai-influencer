import { NextRequest, NextResponse } from 'next/server';
import { optimizeAndAuditSchedule } from '@/lib/schedule-engine';
import {
  getServerProjectConfig,
  getServerQueue,
  setServerQueue,
} from '@/lib/server-store';
import type {
  PlatformAuthRecord,
  ScheduledPost,
  SchedulerCadence,
} from '@/lib/studio-types';

export async function GET(req: NextRequest) {
  const projectConfig = getServerProjectConfig();
  const timezone =
    req.nextUrl.searchParams.get('timezone') || projectConfig.timezone;
  const cadenceParam = req.nextUrl.searchParams.get('cadence');
  const cadence: SchedulerCadence =
    cadenceParam === 'prime' ||
    cadenceParam === 'high' ||
    cadenceParam === 'balanced'
      ? cadenceParam
      : projectConfig.cadence;
  const startDate = req.nextUrl.searchParams.get('startDate') || undefined;

  const optimization = optimizeAndAuditSchedule({
    posts: getServerQueue(),
    timezone,
    cadence,
    startDate,
  });

  return NextResponse.json({ optimization });
}

export async function POST(req: NextRequest) {
  try {
    const projectConfig = getServerProjectConfig();
    const body = (await req.json()) as {
      posts?: ScheduledPost[];
      platformAuths?: PlatformAuthRecord[];
      timezone?: string;
      cadence?: SchedulerCadence;
      startDate?: string;
      applyToQueue?: boolean;
    };

    const queue = Array.isArray(body.posts) ? body.posts : getServerQueue();
    const timezone = body.timezone?.trim() || projectConfig.timezone;
    const cadence: SchedulerCadence =
      body.cadence === 'prime' ||
      body.cadence === 'high' ||
      body.cadence === 'balanced'
        ? body.cadence
        : projectConfig.cadence;

    const optimization = optimizeAndAuditSchedule({
      posts: queue,
      platformAuths: body.platformAuths,
      timezone,
      cadence,
      startDate: body.startDate,
    });

    if (body.applyToQueue && queue.length > 0) {
      const mapById = new Map(optimization.items.map((item) => [item.postId, item]));
      const updated = queue.map((post) => {
        const opt = mapById.get(post.id);
        if (!opt || post.status === 'Published') return post;
        return {
          ...post,
          scheduledAt: opt.optimizedScheduledAt,
          optimalScore: opt.optimalTrafficScore,
        };
      });
      setServerQueue(updated);
      return NextResponse.json({ optimization, posts: updated });
    }

    return NextResponse.json({ optimization });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Peak schedule optimization failed.',
      },
      { status: 400 }
    );
  }
}
