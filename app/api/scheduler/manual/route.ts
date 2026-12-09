import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import { applyManualPublishAction } from '@/lib/manual-publish-service';
import type { ManualPublishAction } from '@/lib/manual-publish';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!hasValidAdminToken(req.headers.get('authorization'))) {
    return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  }

  const origin = req.headers.get('origin');
  let sameOrigin = false;
  try {
    sameOrigin = Boolean(origin) && new URL(origin!).origin === req.nextUrl.origin;
  } catch {
    sameOrigin = false;
  }
  if (!sameOrigin) {
    return NextResponse.json({ error: 'Cross-origin request rejected.' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as { postId?: unknown; action?: unknown };
    const postId = typeof body.postId === 'string' ? body.postId.trim() : '';
    const action = body.action;
    if (
      !postId ||
      postId.length > 64 ||
      !['opened', 'confirm', 'skip'].includes(String(action))
    ) {
      return NextResponse.json({ error: 'A valid postId and action are required.' }, { status: 400 });
    }

    const result = applyManualPublishAction(postId, action as ManualPublishAction);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }

    return NextResponse.json({
      posts: result.posts,
      action: result.action,
      message: result.message,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Manual publishing action failed.' },
      { status: 500 },
    );
  }
}
