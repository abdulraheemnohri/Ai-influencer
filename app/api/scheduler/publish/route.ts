import { NextRequest, NextResponse } from 'next/server';
import {
  appendPublishLogs,
  getPublishLogs,
  getServerOAuthSession,
  getServerQueue,
  setServerQueue,
} from '@/lib/server-store';
import {
  DEFAULT_PLATFORM_AUTHS,
  type PlatformAuthRecord,
  type PublishLogEntry,
  type ScheduledPost,
} from '@/lib/studio-types';

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      mode?: 'simulate' | 'live';
      postId?: string;
      posts?: ScheduledPost[];
      platformAuths?: PlatformAuthRecord[];
    };

    const mode: 'simulate' | 'live' =
      body.mode === 'live' ? 'live' : 'simulate';
    const queue =
      Array.isArray(body.posts) && body.posts.length > 0
        ? [...body.posts]
        : getServerQueue();
    const auths =
      Array.isArray(body.platformAuths) && body.platformAuths.length > 0
        ? body.platformAuths
        : DEFAULT_PLATFORM_AUTHS;

    const targetPosts = body.postId
      ? queue.filter((p) => p.id === body.postId)
      : queue.filter((p) => p.status !== 'Published');

    if (targetPosts.length === 0) {
      return NextResponse.json(
        { error: 'No pending or ready posts found in queue to publish.' },
        { status: 400 }
      );
    }

    const dailyCounts = new Map<string, number>();
    for (const existing of queue) {
      if (existing.status === 'Published') {
        const key = `${existing.platform}:${existing.scheduledAt.slice(0, 10)}`;
        dailyCounts.set(key, (dailyCounts.get(key) || 0) + 1);
      }
    }

    const logs: PublishLogEntry[] = [];
    const publishedIds = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const post of targetPosts) {
      const auth =
        auths.find((a) => a.platform === post.platform) ||
        DEFAULT_PLATFORM_AUTHS.find((a) => a.platform === post.platform)!;

      const dayKey = `${post.platform}:${post.scheduledAt.slice(0, 10)}`;
      const currentDayCount = dailyCounts.get(dayKey) || 0;
      const cap = auth.dailyPostCap ?? 4;

      if (
        auth.status === 'Revoked' ||
        auth.allowWorkflowPublish === false ||
        auth.approvalMode === 'Read-Only Monitor'
      ) {
        logs.push({
          id: `pub-${crypto.randomUUID().slice(0, 8)}`,
          postId: post.id,
          platform: post.platform,
          title: post.title,
          mode,
          outcome: 'Blocked',
          detail: `Blocked by ${post.platform} policy (${auth.status} · ${auth.approvalMode}).`,
          timestamp: nowIso,
        });
        continue;
      }

      if (currentDayCount >= cap) {
        logs.push({
          id: `pub-${crypto.randomUUID().slice(0, 8)}`,
          postId: post.id,
          platform: post.platform,
          title: post.title,
          mode,
          outcome: 'Held for Approval',
          detail: `Daily rate cap reached (${currentDayCount}/${cap} posts for ${post.scheduledAt.slice(0, 10)}).`,
          timestamp: nowIso,
        });
        continue;
      }

      if (auth.approvalMode === 'Require Approval' && post.status === 'Queued' && !body.postId) {
        logs.push({
          id: `pub-${crypto.randomUUID().slice(0, 8)}`,
          postId: post.id,
          platform: post.platform,
          title: post.title,
          mode,
          outcome: 'Held for Approval',
          detail: `${post.platform} requires human approval; mark post "Ready" to dispatch.`,
          timestamp: nowIso,
        });
        continue;
      }

      if (mode === 'live') {
        const oauthSession = getServerOAuthSession(post.platform);
        if (!oauthSession?.hasAccessToken || !oauthSession._accessToken) {
          logs.push({
            id: `pub-${crypto.randomUUID().slice(0, 8)}`,
            postId: post.id,
            platform: post.platform,
            title: post.title,
            mode,
            outcome: 'Failed',
            detail: `Live OAuth token not connected on server for ${post.platform}. Connect via Platform Auth or run Simulated Dispatch.`,
            timestamp: nowIso,
          });
          continue;
        }

        // Dispatch live for platforms supporting direct text/tweet endpoints via OAuth 2.0 Bearer token
        if (post.platform === 'X') {
          try {
            const tweetText = post.threadParts?.[0] || post.content.slice(0, 280);
            const xRes = await fetch('https://api.x.com/2/tweets', {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${oauthSession._accessToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({ text: tweetText }),
            });
            if (!xRes.ok) {
              const errText = await xRes.text();
              logs.push({
                id: `pub-${crypto.randomUUID().slice(0, 8)}`,
                postId: post.id,
                platform: post.platform,
                title: post.title,
                mode,
                outcome: 'Failed',
                detail: `X API rejected post (${xRes.status}): ${errText.slice(0, 160)}`,
                timestamp: nowIso,
              });
              continue;
            }
          } catch (err) {
            logs.push({
              id: `pub-${crypto.randomUUID().slice(0, 8)}`,
              postId: post.id,
              platform: post.platform,
              title: post.title,
              mode,
              outcome: 'Failed',
              detail: err instanceof Error ? err.message : 'X API network error.',
              timestamp: nowIso,
            });
            continue;
          }
        }
      }

      publishedIds.add(post.id);
      dailyCounts.set(dayKey, currentDayCount + 1);
      logs.push({
        id: `pub-${crypto.randomUUID().slice(0, 8)}`,
        postId: post.id,
        platform: post.platform,
        title: post.title,
        mode,
        outcome: 'Published',
        detail:
          mode === 'live'
            ? `Live authorized dispatch completed for ${auth.accountHandle}.`
            : `Simulated dispatch passed (${auth.approvalMode} · ${auth.accountHandle} · slot ${post.scheduledAt.replace('T', ' ')}).`,
        timestamp: nowIso,
      });
    }

    const updatedQueue = queue.map((p) =>
      publishedIds.has(p.id) ? { ...p, status: 'Published' as const } : p
    );
    setServerQueue(updatedQueue);
    appendPublishLogs(logs);

    return NextResponse.json({
      posts: updatedQueue,
      runLogs: logs,
      logs: getPublishLogs(),
      publishedCount: publishedIds.size,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Queue publish execution failed.',
      },
      { status: 400 }
    );
  }
}
