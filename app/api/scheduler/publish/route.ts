import { NextRequest, NextResponse } from 'next/server';
import {
  appendPublishLogs,
  getPublishLogs,
  getServerOAuthSession,
  getServerProjectConfig,
  getServerQueue,
  setServerQueue,
} from '@/lib/server-store';
import {
  DEFAULT_PLATFORM_AUTHS,
  type PlatformAuthRecord,
  type PublishLogEntry,
  type ScheduledPost,
} from '@/lib/studio-types';

async function dispatchLiveOAuthPost(
  post: ScheduledPost,
  accessToken: string
): Promise<{ ok: true; detail: string } | { ok: false; reason: string }> {
  const fullBody = `${post.content}${
    post.hashtags && post.hashtags.length > 0
      ? `\n\n${post.hashtags.join(' ')}`
      : ''
  }`;

  if (post.platform === 'X') {
    const tweetText = post.threadParts?.[0] || fullBody.slice(0, 280);
    const xRes = await fetch('https://api.x.com/2/tweets', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: tweetText }),
    });
    if (!xRes.ok) {
      const errText = await xRes.text();
      return {
        ok: false,
        reason: `X API rejected post (${xRes.status}): ${errText.slice(0, 160)}`,
      };
    }
    return {
      ok: true,
      detail: 'Dispatched live to X v2 /tweets endpoint via OAuth 2.0.',
    };
  }

  if (post.platform === 'LinkedIn') {
    const meRes = await fetch('https://api.linkedin.com/v2/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
    });
    if (!meRes.ok) {
      const errText = await meRes.text();
      return {
        ok: false,
        reason: `LinkedIn userinfo failed (${meRes.status}): ${errText.slice(0, 140)}`,
      };
    }
    const meData = (await meRes.json()) as { sub?: string };
    if (!meData.sub) {
      return {
        ok: false,
        reason: 'LinkedIn OpenID sub missing from authorized profile.',
      };
    }
    const liRes = await fetch('https://api.linkedin.com/v2/ugcPosts', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
      },
      body: JSON.stringify({
        author: `urn:li:person:${meData.sub}`,
        lifecycleState: 'PUBLISHED',
        specificContent: {
          'com.linkedin.ugc.ShareContent': {
            shareCommentary: { text: fullBody.slice(0, 3000) },
            shareMediaCategory: 'NONE',
          },
        },
        visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
      }),
    });
    if (!liRes.ok) {
      const errText = await liRes.text();
      return {
        ok: false,
        reason: `LinkedIn ugcPosts rejected (${liRes.status}): ${errText.slice(0, 160)}`,
      };
    }
    return {
      ok: true,
      detail: 'Dispatched live to LinkedIn UGC Posts API via OAuth 2.0.',
    };
  }

  if (post.platform === 'Threads') {
    const createRes = await fetch(
      `https://graph.threads.net/v1.0/me/threads?media_type=TEXT&text=${encodeURIComponent(
        fullBody.slice(0, 500)
      )}`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!createRes.ok) {
      const errText = await createRes.text();
      return {
        ok: false,
        reason: `Threads container creation failed (${createRes.status}): ${errText.slice(0, 150)}`,
      };
    }
    const created = (await createRes.json()) as { id?: string };
    if (!created.id) {
      return { ok: false, reason: 'Threads API did not return creation_id.' };
    }
    const publishRes = await fetch(
      `https://graph.threads.net/v1.0/me/threads_publish?creation_id=${encodeURIComponent(
        created.id
      )}`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}` },
      }
    );
    if (!publishRes.ok) {
      const errText = await publishRes.text();
      return {
        ok: false,
        reason: `Threads publish failed (${publishRes.status}): ${errText.slice(0, 150)}`,
      };
    }
    return {
      ok: true,
      detail: 'Dispatched live to Threads API via OAuth 2.0.',
    };
  }

  return {
    ok: false,
    reason: `${post.platform} requires hosted media assets (video/image URL) for automated API upload; upload media in Visual Studio or mark Published after native posting.`,
  };
}

export async function POST(req: NextRequest) {
  try {
    const projectConfig = getServerProjectConfig();
    const body = (await req.json()) as {
      mode?: 'live' | 'manual';
      postId?: string;
      posts?: ScheduledPost[];
      platformAuths?: PlatformAuthRecord[];
    };

    const mode: 'live' | 'manual' = body.mode === 'manual' ? 'manual' : 'live';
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

      if (projectConfig.enforceDailyCaps && currentDayCount >= cap) {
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

      if (
        auth.approvalMode === 'Require Approval' &&
        post.status === 'Queued' &&
        !body.postId
      ) {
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
            detail: `No live OAuth token connected on server for ${post.platform}. Connect via Platform Auth or mark manually published.`,
            timestamp: nowIso,
          });
          continue;
        }

        try {
          const result = await dispatchLiveOAuthPost(
            post,
            oauthSession._accessToken
          );
          if (!result.ok) {
            logs.push({
              id: `pub-${crypto.randomUUID().slice(0, 8)}`,
              postId: post.id,
              platform: post.platform,
              title: post.title,
              mode,
              outcome: 'Failed',
              detail: result.reason,
              timestamp: nowIso,
            });
            continue;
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
            detail: result.detail,
            timestamp: nowIso,
          });
          continue;
        } catch (err) {
          logs.push({
            id: `pub-${crypto.randomUUID().slice(0, 8)}`,
            postId: post.id,
            platform: post.platform,
            title: post.title,
            mode,
            outcome: 'Failed',
            detail:
              err instanceof Error
                ? err.message
                : `${post.platform} network dispatch error.`,
            timestamp: nowIso,
          });
          continue;
        }
      }

      publishedIds.add(post.id);
      dailyCounts.set(dayKey, currentDayCount + 1);
      logs.push({
        id: `pub-${crypto.randomUUID().slice(0, 8)}`,
        postId: post.id,
        platform: post.platform,
        title: post.title,
        mode: 'manual',
        outcome: 'Published',
        detail: `Marked Published by creator (${auth.accountHandle} · slot ${post.scheduledAt.replace('T', ' ')}).`,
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
