import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import { applyManualPublishAction } from '@/lib/manual-publish-service';
import type { ManualPublishAction } from '@/lib/manual-publish';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface RouteContext {
  params: Promise<{ id: string; action: string }>;
}

export async function POST(req: NextRequest, context: RouteContext) {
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
    return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  }

  const params = await context.params;
  const postId = typeof params.id === 'string' ? params.id.trim() : '';
  const action = params.action as ManualPublishAction;
  if (
    !postId ||
    postId.length > 64 ||
    !['opened', 'confirm', 'skip'].includes(action)
  ) {
    return NextResponse.json({ error: 'A valid post ID and action are required.' }, { status: 400 });
  }

  try {
    const result = applyManualPublishAction(postId, action);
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
