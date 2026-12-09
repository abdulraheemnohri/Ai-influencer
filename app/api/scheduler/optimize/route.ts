import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import { optimizeAndAuditSchedule } from '@/lib/schedule-engine';
import {
  getServerControlConfig,
  getServerPlatformAuths,
  getServerProjectConfig,
  getServerQueue,
  setServerQueue,
} from '@/lib/server-store';
import type { SchedulerCadence } from '@/lib/studio-types';

export async function GET(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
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
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  const origin = req.headers.get('origin');
  if (!origin || new URL(origin).origin !== req.nextUrl.origin) {
    return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  }
  try {
    if (!getServerControlConfig().schedulerEnabled) {
      return NextResponse.json({ error: 'Server scheduler is disabled in Server Control Center.' }, { status: 423 });
    }
    const projectConfig = getServerProjectConfig();
    const body = (await req.json()) as {
      timezone?: string;
      cadence?: SchedulerCadence;
      startDate?: string;
      applyToQueue?: boolean;
    };

    // Optimization uses server-owned queue and platform policy only.
    const queue = getServerQueue();
    const timezone = body.timezone?.trim() || projectConfig.timezone;
    const cadence: SchedulerCadence =
      body.cadence === 'prime' ||
      body.cadence === 'high' ||
      body.cadence === 'balanced'
        ? body.cadence
        : projectConfig.cadence;

    const optimization = optimizeAndAuditSchedule({
      posts: queue,
      platformAuths: getServerPlatformAuths(),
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
