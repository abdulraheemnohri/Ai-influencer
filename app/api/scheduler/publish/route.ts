import { NextRequest, NextResponse } from 'next/server';
import { hasValidAdminToken } from '@/lib/admin-auth';
import { PLATFORM_PUBLISH_CAPABILITIES } from '@/lib/platform-capabilities';
import { DEFAULT_LINKEDIN_API_VERSION, resolveLinkedInApiVersion } from '@/lib/linkedin-version';
import { workspaceDayKey } from '@/lib/scheduler-worker-policy';
import { hasVerifiedWebhookPublication, postWebhookJson, validateWebhookUrl, WebhookValidationError } from '@/lib/webhook-security';
import {
  commitServerQueuePostPatchesAndLogs,
  getDirectConnectorSession,
  getServerOAuthSession,
  getServerControlConfig,
  getServerPlatformAuths,
  getServerProjectConfig,
  getServerQueue,
} from '@/lib/server-store';
import { tryAcquirePublishLocks } from '@/lib/publish-lock';
import {
  type PublishLogEntry,
  type ScheduledPost,
} from '@/lib/studio-types';

const LINKEDIN_API_VERSION = resolveLinkedInApiVersion(
  process.env.LINKEDIN_API_VERSION,
  DEFAULT_LINKEDIN_API_VERSION,
);

async function dispatchLiveOAuthPost(
  post: ScheduledPost,
  accessToken: string
): Promise<{ ok: true; detail: string; platformPostId: string } | { ok: false; reason: string; uncertain?: boolean; manualRequired?: boolean }> {
  const fullBody = `${post.content}${
    post.hashtags && post.hashtags.length > 0
      ? `

${post.hashtags.join(' ')}`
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
    const xPayload = (await xRes.json().catch(() => null)) as
      | { data?: { id?: string } }
      | null;
    const platformPostId = xPayload?.data?.id?.trim();
    if (!platformPostId) {
      return {
        ok: false,
        uncertain: true,
        reason: 'X returned a successful response without a verifiable post ID. Check the account before confirming or skipping; automatic retry is held to prevent duplicates.',
      };
    }
    return {
      ok: true,
      platformPostId,
      detail: `Published to X v2 /tweets (post ID ${platformPostId}) via OAuth 2.0.`,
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
    const liRes = await fetch('https://api.linkedin.com/rest/posts', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
        'X-Restli-Protocol-Version': '2.0.0',
        'Linkedin-Version': LINKEDIN_API_VERSION,
      },
      body: JSON.stringify({
        author: `urn:li:person:${meData.sub}`,
        commentary: fullBody.slice(0, 3000),
        visibility: 'PUBLIC',
        distribution: {
          feedDistribution: 'MAIN_FEED',
          targetEntities: [],
          thirdPartyDistributionChannels: [],
        },
        lifecycleState: 'PUBLISHED',
        isReshareDisabledByAuthor: false,
      }),
    });
    if (!liRes.ok) {
      const errText = await liRes.text();
      return {
        ok: false,
        reason: `LinkedIn Posts API rejected (${liRes.status}): ${errText.slice(0, 160)}`,
      };
    }
    const platformPostId =
      liRes.headers.get('x-restli-id') ||
      (await liRes.json().catch(() => null) as { id?: string } | null)?.id;
    if (!platformPostId?.trim()) {
      return {
        ok: false,
        uncertain: true,
        reason: 'LinkedIn returned a successful response without a verifiable post URN. Check the account before confirming or skipping; automatic retry is held to prevent duplicates.',
      };
    }
    return {
      ok: true,
      platformPostId: platformPostId.trim(),
      detail: `Published to LinkedIn Posts API (post ${platformPostId.trim()}) via OAuth 2.0.`,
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
    const published = (await publishRes.json().catch(() => null)) as
      | { id?: string }
      | null;
    const platformPostId = published?.id?.trim();
    if (!platformPostId) {
      return {
        ok: false,
        uncertain: true,
        reason: 'Threads returned a successful publish response without a verifiable post ID. Check the account before confirming or skipping; automatic retry is held to prevent duplicates.',
      };
    }
    return {
      ok: true,
      platformPostId,
      detail: `Published to Threads (post ID ${platformPostId}) via OAuth 2.0.`,
    };
  }

  const capability = PLATFORM_PUBLISH_CAPABILITIES[post.platform];
  return {
    ok: false,
    manualRequired: true,
    reason: capability.detail,
  };
}

export async function POST(req: NextRequest) {
  let releasePublishLocks: (() => void) | undefined;
  if (!hasValidAdminToken(req.headers.get('authorization'))) return NextResponse.json({ error: 'Server admin token required.' }, { status: 403 });
  const origin = req.headers.get('origin');
  if (!origin || new URL(origin).origin !== req.nextUrl.origin) {
    return NextResponse.json({ error: 'Same-origin request required.' }, { status: 403 });
  }
  try {
    const serverControl = getServerControlConfig();
    if (!serverControl.schedulerEnabled) return NextResponse.json({ error: 'Server scheduler is disabled in Server Control Center.' }, { status: 423 });
    const projectConfig = getServerProjectConfig();
    const body = (await req.json()) as {
      mode?: 'live' | 'manual';
      postId?: string;
    };

    const mode: 'live' | 'manual' = body.mode === 'manual' ? 'manual' : 'live';
    // The browser may select an ID and mode, but cannot supply queue contents or policy.
    const queue = getServerQueue();
    const auths = getServerPlatformAuths();

    const requestedPost = body.postId
      ? queue.find((post) => post.id === body.postId)
      : undefined;
    if (body.postId && !requestedPost) {
      return NextResponse.json({ error: 'Scheduled post was not found.' }, { status: 404 });
    }
    if (
      requestedPost &&
      (
        requestedPost.status === 'Published' ||
        requestedPost.manualPublishState === 'confirmed' ||
        requestedPost.manualPublishState === 'skipped'
      )
    ) {
      return NextResponse.json({ error: 'This post is already in a terminal publishing state.' }, { status: 409 });
    }
    if (
      requestedPost &&
      (requestedPost.manualPublishState === 'awaiting_creator' || requestedPost.manualPublishState === 'opened')
    ) {
      return NextResponse.json({
        error: 'This post is waiting for creator confirmation. Verify the destination and confirm or skip it before attempting another dispatch.',
      }, { status: 409 });
    }

    const targetPosts = body.postId
      ? queue.filter((post) => post.id === body.postId)
      : queue.filter((post) =>
          post.status !== 'Published' &&
          post.manualPublishState !== 'skipped' &&
          post.manualPublishState !== 'confirmed' &&
          post.manualPublishState !== 'awaiting_creator' &&
          post.manualPublishState !== 'opened'
        );

    if (targetPosts.length === 0) {
      return NextResponse.json(
        { error: 'No pending or ready posts found in queue to publish.' },
        { status: 400 }
      );
    }

    const lease = tryAcquirePublishLocks(targetPosts.map((post) => post.id));
    if (!lease) {
      return NextResponse.json({
        error: 'One or more selected posts are already being dispatched. Wait for the current result before retrying.',
      }, { status: 409 });
    }
    releasePublishLocks = lease.release;

    const timezone = projectConfig.timezone || 'UTC';
    const dailyCounts = new Map<string, number>();
    for (const existing of queue) {
      if (existing.status === 'Published' || existing.manualPublishState === 'awaiting_creator' || existing.manualPublishState === 'opened' || existing.manualPublishState === 'confirmed') {
        const day = workspaceDayKey(existing.scheduledAt, timezone);
        if (!day) continue;
        const key = existing.platform + ':' + day;
        dailyCounts.set(key, (dailyCounts.get(key) || 0) + 1);
      }
    }
    const logs: PublishLogEntry[] = [];
    const publishedIds = new Set<string>();
    const awaitingManualIds = new Set<string>();
    const nowIso = new Date().toISOString();

    for (const post of targetPosts) {
      if (mode === 'manual' && (post.manualPublishState === 'awaiting_creator' || post.manualPublishState === 'opened')) {
        continue;
      }
      const auth =
        auths.find((a) => a.platform === post.platform);
      if (!auth) {
        logs.push({ id: `pub-${crypto.randomUUID().slice(0, 8)}`, postId: post.id, platform: post.platform, title: post.title, mode, outcome: 'Blocked', detail: 'No server-side platform policy is configured.', timestamp: nowIso });
        continue;
      }

      const workspaceDay = workspaceDayKey(post.scheduledAt, timezone);
      if (!workspaceDay) {
        logs.push({
          id: 'pub-' + crypto.randomUUID().slice(0, 8),
          postId: post.id,
          platform: post.platform,
          title: post.title,
          mode,
          outcome: 'Blocked',
          detail: 'Invalid scheduled time or workspace timezone (' + timezone + '); correct the schedule before dispatch.',
          timestamp: nowIso,
        });
        continue;
      }
      const dayKey = post.platform + ':' + workspaceDay;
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
          detail: 'Daily rate cap reached (' + currentDayCount + '/' + cap + ' posts for workspace day ' + workspaceDay + ').',
          timestamp: nowIso,
        });
        continue;
      }

      if (mode === 'manual' && post.status !== 'Ready') {
        logs.push({ id: `pub-${crypto.randomUUID().slice(0, 8)}`, postId: post.id, platform: post.platform, title: post.title, mode, outcome: 'Held for Approval', detail: 'Manual publishing requires the post to be explicitly marked Ready.', timestamp: nowIso });
        continue;
      }

      if (
        auth.approvalMode === 'Require Approval' &&
        post.status === 'Queued'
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
        const directConnector = getDirectConnectorSession(post.platform);
        const oauthSession = getServerOAuthSession(post.platform);

        // 1. OAuth-Free Webhook Bridge (n8n / Make / Zapier / Custom Endpoint)
        const targetWebhookUrl = directConnector?.mode === 'webhook' ? directConnector.webhookUrl : undefined;

        if (targetWebhookUrl) {
          try {
            // Validate DNS at dispatch time and pin the request to that resolved address.
            await validateWebhookUrl(targetWebhookUrl);
            const hookRes = await postWebhookJson(targetWebhookUrl, {
              source: 'PulseCraft',
              mode: 'webhook_direct',
              platform: post.platform,
              accountHandle: directConnector?.accountHandle || auth.accountHandle,
              post: {
                id: post.id,
                title: post.title,
                content: post.content,
                hashtags: post.hashtags,
                threadParts: post.threadParts,
                mediaSpec: post.mediaSpec,
                scheduledAt: post.scheduledAt,
              },
              dispatchedAt: nowIso,
            });

            if (!hookRes.ok && hookRes.status < 500) {
              logs.push({
                id: 'pub-' + crypto.randomUUID().slice(0, 8),
                postId: post.id,
                platform: post.platform,
                title: post.title,
                mode,
                outcome: 'Failed',
                detail: 'Webhook endpoint rejected the request with HTTP ' + hookRes.status + '. The request was not accepted for publication; correct the receiver/configuration and retry.',
                timestamp: nowIso,
              });
              continue;
            }

            if (hasVerifiedWebhookPublication(hookRes)) {
              const receipt = JSON.parse(hookRes.body) as { platformPostId: string };
              publishedIds.add(post.id);
              dailyCounts.set(dayKey, currentDayCount + 1);
              logs.push({
                id: 'pub-' + crypto.randomUUID().slice(0, 8),
                postId: post.id,
                platform: post.platform,
                title: post.title,
                mode,
                outcome: 'Published',
                detail: 'Webhook adapter confirmed publication for platform post ' + receipt.platformPostId.trim() + ' (HTTP ' + hookRes.status + ').',
                timestamp: nowIso,
              });
              continue;
            }

            // 2xx without a receipt, and any 5xx response, may indicate the
            // receiver performed the action but failed to confirm it. Do not retry.
            awaitingManualIds.add(post.id);
            dailyCounts.set(dayKey, currentDayCount + 1);
            logs.push({
              id: 'pub-' + crypto.randomUUID().slice(0, 8),
              postId: post.id,
              platform: post.platform,
              title: post.title,
              mode,
              outcome: 'Held for Approval',
              detail: 'Webhook returned HTTP ' + hookRes.status + ' without a verified publication receipt. Check the destination platform, then confirm or skip this draft in Publishing Center. Automatic retry is held to prevent duplicates.',
              timestamp: nowIso,
            });
            continue;
          } catch (err) {
            if (err instanceof WebhookValidationError) {
              logs.push({
                id: 'pub-' + crypto.randomUUID().slice(0, 8),
                postId: post.id,
                platform: post.platform,
                title: post.title,
                mode,
                outcome: 'Blocked',
                detail: 'Webhook destination was blocked by server network policy: ' + err.message,
                timestamp: nowIso,
              });
              continue;
            }

            // Timeouts/network errors may occur after the receiver accepted the request; do not blindly retry.
            awaitingManualIds.add(post.id);
            dailyCounts.set(dayKey, currentDayCount + 1);
            logs.push({
              id: 'pub-' + crypto.randomUUID().slice(0, 8),
              postId: post.id,
              platform: post.platform,
              title: post.title,
              mode,
              outcome: 'Held for Approval',
              detail: err instanceof Error ? 'Webhook outcome is uncertain (' + err.message + '). Verify the destination platform before confirming or skipping; automatic retry is held to prevent duplicates.' : 'Webhook outcome is uncertain. Verify the destination platform before confirming or skipping; automatic retry is held to prevent duplicates.',
              timestamp: nowIso,
            });
            continue;
          }
        }

        // 3. OAuth-Free Direct API Token OR OAuth 2.0 Token
        const activeToken =
          (directConnector?.mode === 'direct_token'
            ? directConnector._accessToken
            : undefined) || oauthSession?._accessToken;

        if (!activeToken) {
          logs.push({
            id: `pub-${crypto.randomUUID().slice(0, 8)}`,
            postId: post.id,
            platform: post.platform,
            title: post.title,
            mode,
            outcome: 'Failed',
            detail: `No verified server-side publisher is connected for ${post.platform}. Connect an approved OAuth, direct-token, or webhook adapter. Local Bridge status alone is not proof of publication.`,
            timestamp: nowIso,
          });
          continue;
        }

        try {
          const result = await dispatchLiveOAuthPost(post, activeToken);
          if (!result.ok) {
            if (result.uncertain || result.manualRequired) {
              awaitingManualIds.add(post.id);
              dailyCounts.set(dayKey, currentDayCount + 1);
            }
            logs.push({
              id: `pub-${crypto.randomUUID().slice(0, 8)}`,
              postId: post.id,
              platform: post.platform,
              title: post.title,
              mode,
              outcome: result.uncertain || result.manualRequired ? 'Held for Approval' : 'Failed',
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
            detail: directConnector?.mode === 'direct_token'
              ? result.detail.replace('via OAuth 2.0', 'via Direct Access Token (OAuth-free)')
              : result.detail,
            timestamp: nowIso,
          });
          continue;
        } catch (err) {
          // A network failure can occur after a platform accepted the request.
          // Require creator verification instead of enabling a duplicate retry.
          awaitingManualIds.add(post.id);
          dailyCounts.set(dayKey, currentDayCount + 1);
          logs.push({
            id: `pub-${crypto.randomUUID().slice(0, 8)}`,
            postId: post.id,
            platform: post.platform,
            title: post.title,
            mode,
            outcome: 'Held for Approval',
            detail: err instanceof Error
              ? `The ${post.platform} API outcome is uncertain (${err.message}). Check the platform before confirming or skipping; automatic retry is held to prevent duplicate publication.`
              : `The ${post.platform} API outcome is uncertain. Check the platform before confirming or skipping; automatic retry is held to prevent duplicate publication.`,
            timestamp: nowIso,
          });
          continue;
        }
      }

      awaitingManualIds.add(post.id);
      dailyCounts.set(dayKey, currentDayCount + 1);
      logs.push({
        id: `pub-${crypto.randomUUID().slice(0, 8)}`,
        postId: post.id,
        platform: post.platform,
        title: post.title,
        mode: 'manual',
        outcome: 'Held for Approval',
        detail: `Manual draft is ready for creator action (${auth.accountHandle} · slot ${post.scheduledAt.replace('T', ' ')}). Copy the draft, publish natively, then confirm in Publishing Center.`,
        timestamp: nowIso,
      });
    }

    const patches: Array<{ id: string; patch: Partial<ScheduledPost> }> = [
      ...[...publishedIds].map((id) => ({
        id,
        patch: { status: 'Published' as const },
      })),
      ...[...awaitingManualIds].map((id) => ({
        id,
        patch: {
          manualPublishState: 'awaiting_creator' as const,
          manualPublishNotifiedAt: nowIso,
        },
      })),
    ];
    const committed = commitServerQueuePostPatchesAndLogs(patches, logs);

    return NextResponse.json({
      posts: committed.queue,
      runLogs: logs,
      logs: committed.logs,
      publishedCount: publishedIds.size,
      manualReadyCount: awaitingManualIds.size,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : 'Queue publish execution failed.',
      },
      { status: 400 }
    );
  } finally {
    releasePublishLocks?.();
  }
}
