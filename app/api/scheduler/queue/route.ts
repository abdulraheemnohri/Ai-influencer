import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import {
  addToServerQueue,
  deleteServerQueuePost,
  getPublishLogs,
  getServerQueue,
  setServerQueue,
  updateServerQueuePost,
} from '@/lib/server-store';
import { PLATFORMS, type ScheduledPost, type SocialPlatform } from '@/lib/studio-types';

function sanitizePost(raw: unknown): ScheduledPost | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const platform = String(obj.platform || '') as SocialPlatform;
  if (!PLATFORMS.includes(platform)) return null;
  const title = String(obj.title || '').trim();
  const content = String(obj.content || '').trim();
  if (!title || !content) return null;

  const statusRaw = String(obj.status || 'Queued');
  const status: ScheduledPost['status'] =
    statusRaw === 'Ready' ? 'Ready' : 'Queued';

  return {
    id:
      typeof obj.id === 'string' && obj.id.trim()
        ? obj.id.trim().slice(0, 64)
        : `sched-${crypto.randomUUID().slice(0, 8)}`,
    platform,
    title: title.slice(0, 180),
    content: content.slice(0, 10000),
    threadParts: Array.isArray(obj.threadParts)
      ? obj.threadParts.map((p) => String(p).slice(0, 320))
      : undefined,
    hashtags: Array.isArray(obj.hashtags)
      ? obj.hashtags.map((t) => String(t).slice(0, 60)).filter(Boolean)
      : [],
    mediaSpec: String(obj.mediaSpec || 'Standard Media').slice(0, 180),
    scheduledAt: String(obj.scheduledAt || '2026-12-12T10:00').slice(0, 32),
    status,
    suggestedHashtags: Array.isArray(obj.suggestedHashtags)
      ? (obj.suggestedHashtags as ScheduledPost['suggestedHashtags'])
      : undefined,
    decisionCheck:
      obj.decisionCheck && typeof obj.decisionCheck === 'object'
        ? (obj.decisionCheck as ScheduledPost['decisionCheck'])
        : undefined,
    optimalScore:
      typeof obj.optimalScore === 'number' ? obj.optimalScore : undefined,
    optimalWindowLabel:
      typeof obj.optimalWindowLabel === 'string'
        ? obj.optimalWindowLabel
        : undefined,
  };
}

export async function GET(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  return NextResponse.json({
    posts: getServerQueue(),
    logs: getPublishLogs(),
  });
}

export async function POST(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  const origin = req.headers.get('origin');
  if (!origin || new URL(origin).origin !== req.nextUrl.origin) {
    return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  }
  try {
    const body = (await req.json()) as {
      action?: 'sync' | 'enqueue';
      posts?: unknown[];
      post?: unknown;
    };

    if (body.action === 'sync' && Array.isArray(body.posts)) {
      const cleaned = body.posts
        .map(sanitizePost)
        .filter((p): p is ScheduledPost => p !== null);
      const currentById = new Map(getServerQueue().map((post) => [post.id, post]));
      const merged: ScheduledPost[] = cleaned.map((incoming): ScheduledPost => {
        const current = currentById.get(incoming.id);
        if (!current) return incoming;
        const protectedStatus: ScheduledPost['status'] = current.status === 'Published'
          ? 'Published'
          : incoming.status === 'Published'
            ? current.status
            : incoming.status;
        return {
          ...incoming,
          status: protectedStatus,
          manualPublishState: current.manualPublishState,
          manualPublishNotifiedAt: current.manualPublishNotifiedAt,
          manualPublishConfirmedAt: current.manualPublishConfirmedAt,
        };
      });
      const updated = setServerQueue(merged);
      return NextResponse.json({ posts: updated, logs: getPublishLogs() });
    }

    const candidates = Array.isArray(body.posts)
      ? body.posts
      : body.post
        ? [body.post]
        : [];
    const cleaned = candidates
      .map(sanitizePost)
      .filter((p): p is ScheduledPost => p !== null);

    if (cleaned.length === 0) {
      return NextResponse.json(
        { error: 'Provide at least one valid scheduled post payload.' },
        { status: 400 }
      );
    }

    const updated = addToServerQueue(cleaned);
    return NextResponse.json({ posts: updated, addedCount: cleaned.length });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Queue update failed.' },
      { status: 400 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  const origin = req.headers.get('origin');
  if (!origin || new URL(origin).origin !== req.nextUrl.origin) {
    return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  }
  try {
    const body = (await req.json()) as {
      id?: string;
      status?: ScheduledPost['status'];
      scheduledAt?: string;
      content?: string;
      hashtags?: string[];
    };

    const id = (body.id || '').trim();
    if (!id) {
      return NextResponse.json({ error: 'Post id is required.' }, { status: 400 });
    }

    const existingPost = getServerQueue().find((post) => post.id === id);
    if (!existingPost) return NextResponse.json({ error: 'Scheduled post was not found.' }, { status: 404 });
    if (existingPost.status === 'Published') {
      return NextResponse.json({ error: 'Published posts cannot be reset through queue editing.' }, { status: 409 });
    }

    const patch: Partial<ScheduledPost> = {};
    if (body.status === 'Queued' || body.status === 'Ready') {
      patch.status = body.status;
    }
    if (typeof body.scheduledAt === 'string' && body.scheduledAt.trim()) {
      patch.scheduledAt = body.scheduledAt.trim().slice(0, 32);
    }
    if (typeof body.content === 'string' && body.content.trim()) {
      patch.content = body.content.trim().slice(0, 10000);
    }
    if (Array.isArray(body.hashtags)) {
      patch.hashtags = body.hashtags.map((t) => String(t).trim()).filter(Boolean);
    }

    const updated = updateServerQueuePost(id, patch);
    return NextResponse.json({ posts: updated });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Failed to update post.' },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  const origin = req.headers.get('origin');
  if (!origin || new URL(origin).origin !== req.nextUrl.origin) {
    return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  }
  const id = req.nextUrl.searchParams.get('id')?.trim();
  if (!id) {
    return NextResponse.json({ error: 'Post id query parameter is required.' }, { status: 400 });
  }
  const updated = deleteServerQueuePost(id);
  return NextResponse.json({ posts: updated });
}
