import {
  DEFAULT_PROJECT_CONFIG,
  DEFAULT_PLATFORM_AUTHS,
  DEFAULT_SCHEDULED_POSTS,
  type DirectConnectorMode,
  type PlatformAuthRecord,
  type ProjectControlConfig,
  type PublishLogEntry,
  type ScheduledPost,
  type SocialPlatform,
} from './studio-types';
import { readPersistedSchedulerState, writePersistedSchedulerState } from './scheduler-persistence';
import { DEFAULT_SERVER_CONTROL_CONFIG, type ServerControlConfig } from './server-control';
import { getLocalVaultValue, setLocalConfigValues } from './local-vault';

export interface ServerOAuthSession {
  platform: SocialPlatform;
  accountHandle?: string;
  scopes: string[];
  connectedAt: string;
  expiresAt?: string;
  hasAccessToken: boolean;
  hasRefreshToken: boolean;
  // Tokens remain strictly server-side and are never serialized to client responses
  _accessToken?: string;
  _refreshToken?: string;
}

export interface SanitizedOAuthSession {
  platform: SocialPlatform;
  accountHandle?: string;
  scopes: string[];
  connectedAt: string;
  expiresAt?: string;
  hasAccessToken: boolean;
  hasRefreshToken: boolean;
}

export interface DirectConnectorSession {
  platform: SocialPlatform;
  mode: Exclude<DirectConnectorMode, 'oauth'>;
  accountHandle?: string;
  webhookUrl?: string;
  hasAccessToken: boolean;
  connectedAt: string;
  // Tokens remain strictly server-side and are never serialized to client responses
  _accessToken?: string;
}

export interface SanitizedDirectConnectorSession {
  platform: SocialPlatform;
  mode: Exclude<DirectConnectorMode, 'oauth'>;
  accountHandle?: string;
  webhookUrl?: string;
  hasAccessToken: boolean;
  connectedAt: string;
}

interface PulseCraftServerState {
  queue: ScheduledPost[];
  publishLogs: PublishLogEntry[];
  oauthSessions: Partial<Record<SocialPlatform, ServerOAuthSession>>;
  directConnectors: Partial<Record<SocialPlatform, DirectConnectorSession>>;
  projectConfig: ProjectControlConfig;
  platformAuths: PlatformAuthRecord[];
  serverControl: ServerControlConfig;
}

const globalForStore = globalThis as unknown as {
  __pulsecraftServerStore?: PulseCraftServerState;
};

function persistStore(store: PulseCraftServerState): void {
  // OAuth tokens and direct-connector credentials are deliberately excluded.
  writePersistedSchedulerState({
    queue: store.queue,
    publishLogs: store.publishLogs,
    projectConfig: store.projectConfig,
    platformAuths: store.platformAuths,
    serverControl: store.serverControl,
  });
}

function getStore(): PulseCraftServerState {
  if (!globalForStore.__pulsecraftServerStore) {
    const persisted = readPersistedSchedulerState();
    globalForStore.__pulsecraftServerStore = {
      queue: Array.isArray(persisted?.queue) ? persisted.queue : [...DEFAULT_SCHEDULED_POSTS],
      publishLogs: Array.isArray(persisted?.publishLogs) ? persisted.publishLogs : [],
      platformAuths: Array.isArray(persisted?.platformAuths) ? persisted.platformAuths : DEFAULT_PLATFORM_AUTHS.map((item) => ({ ...item, scopes: [...item.scopes], availableScopes: item.availableScopes ? [...item.availableScopes] : undefined })),
      serverControl: { ...DEFAULT_SERVER_CONTROL_CONFIG, ...persisted?.serverControl },
      oauthSessions: (() => {
        try {
          const raw = getLocalVaultValue('PULSECRAFT_OAUTH_SESSIONS');
          return raw ? JSON.parse(raw) as Partial<Record<SocialPlatform, ServerOAuthSession>> : {};
        } catch {
          console.error('[PulseCraft] Encrypted OAuth session restore failed.');
          return {};
        }
      })(),
      directConnectors: (() => {
        try {
          const raw = getLocalVaultValue('PULSECRAFT_DIRECT_CONNECTOR_SESSIONS');
          return raw ? JSON.parse(raw) as Partial<Record<SocialPlatform, DirectConnectorSession>> : {};
        } catch {
          console.error('[PulseCraft] Encrypted direct connector restore failed.');
          return {};
        }
      })(),
      projectConfig: persisted?.projectConfig && typeof persisted.projectConfig === 'object'
        ? { ...DEFAULT_PROJECT_CONFIG, ...persisted.projectConfig }
        : { ...DEFAULT_PROJECT_CONFIG },
    };
  }
  if (!globalForStore.__pulsecraftServerStore.directConnectors) {
    globalForStore.__pulsecraftServerStore.directConnectors = {};
  }
  return globalForStore.__pulsecraftServerStore;
}

export function getServerControlConfig(): ServerControlConfig {
  return { ...getStore().serverControl };
}

export function setServerControlConfig(config: ServerControlConfig): ServerControlConfig {
  const store = getStore();
  // Never lower the configured limit below the number of posts already stored.
  store.serverControl = { ...config, maxQueueItems: Math.max(config.maxQueueItems, store.queue.length) };
  persistStore(store);
  return { ...store.serverControl };
}

export function getServerPlatformAuths(): PlatformAuthRecord[] {
  return getStore().platformAuths.map((item) => ({ ...item, scopes: [...item.scopes], availableScopes: item.availableScopes ? [...item.availableScopes] : undefined }));
}

export function setServerPlatformAuths(next: PlatformAuthRecord[]): PlatformAuthRecord[] {
  const store = getStore();
  // Connector URLs and credentials are not part of workspace policy persistence.
  store.platformAuths = next.map((item) => ({ ...item, webhookUrl: undefined, scopes: [...item.scopes], availableScopes: item.availableScopes ? [...item.availableScopes] : undefined }));
  persistStore(store);
  return getServerPlatformAuths();
}

export function getEffectivePlatformAuths(): PlatformAuthRecord[] {
  const policies = getServerPlatformAuths();
  const oauthSessions = listSanitizedOAuthSessions();
  const directConnectors = listSanitizedDirectConnectors();

  return policies.map((policy) => {
    const oauth = oauthSessions[policy.platform];
    if (oauth?.hasAccessToken && policy.status !== 'Revoked') {
      return {
        ...policy,
        status: 'Connected (OAuth)' as const,
        accountHandle: oauth.accountHandle || policy.accountHandle,
        scopes: [...oauth.scopes],
        lastVerifiedAt: oauth.connectedAt,
      };
    }

    const direct = directConnectors[policy.platform];
    if (direct && policy.status !== 'Revoked') {
      const status = direct.mode === 'webhook'
        ? 'Connected (Webhook)' as const
        : direct.mode === 'local_bridge'
          ? 'Connected (Local Bridge)' as const
          : 'Connected (Direct)' as const;
      return {
        ...policy,
        status,
        connectorMode: direct.mode,
        accountHandle: direct.accountHandle || policy.accountHandle,
        webhookUrl: direct.webhookUrl,
        lastVerifiedAt: direct.connectedAt,
      };
    }

    return policy;
  });
}

export function getServerProjectConfig(): ProjectControlConfig {
  return { ...getStore().projectConfig };
}

export function updateServerProjectConfig(
  patch: Partial<ProjectControlConfig>
): ProjectControlConfig {
  const store = getStore();
  store.projectConfig = {
    ...store.projectConfig,
    ...patch,
  };
  persistStore(store);
  return { ...store.projectConfig };
}

export function resetServerProjectConfig(): ProjectControlConfig {
  const store = getStore();
  store.projectConfig = { ...DEFAULT_PROJECT_CONFIG };
  persistStore(store);
  return { ...store.projectConfig };
}

export function getServerQueue(): ScheduledPost[] {
  return [...getStore().queue];
}

/**
 * Commit a queue snapshot and its audit rows as one durable state transition.
 * In-memory state changes only after the atomic file replacement succeeds.
 */
export function commitServerQueueAndLogs(
  nextQueue: ScheduledPost[],
  entries: PublishLogEntry[],
): { queue: ScheduledPost[]; logs: PublishLogEntry[] } {
  const store = getStore();
  const boundedQueue = [...nextQueue].slice(0, store.serverControl.maxQueueItems);
  const nextLogs = [...entries, ...store.publishLogs].slice(
    0,
    store.serverControl.publishLogRetention,
  );

  writePersistedSchedulerState({
    queue: boundedQueue,
    publishLogs: nextLogs,
    projectConfig: store.projectConfig,
    platformAuths: store.platformAuths,
    serverControl: store.serverControl,
  });

  store.queue = boundedQueue;
  store.publishLogs = nextLogs;
  return { queue: [...store.queue], logs: [...store.publishLogs] };
}

/**
 * Apply only the requested post-state changes to the latest in-memory queue.
 * This avoids writing an old queue snapshot after an async platform request
 * has yielded to other requests that changed unrelated queue items.
 */
export function commitServerQueuePostPatchesAndLogs(
  patches: Array<{ id: string; patch: Partial<ScheduledPost> }>,
  entries: PublishLogEntry[],
): { queue: ScheduledPost[]; logs: PublishLogEntry[] } {
  const store = getStore();
  const patchById = new Map(patches.map(({ id, patch }) => [id, patch]));
  const nextQueue = store.queue.map((post) => {
    const patch = patchById.get(post.id);
    return patch ? { ...post, ...patch, id: post.id } : post;
  });
  return commitServerQueueAndLogs(nextQueue, entries);
}

/**
 * Atomically promote due posts and append their audit rows in the same
 * persistence write. Re-checks eligibility against the current server queue
 * so stale worker snapshots cannot duplicate a promotion.
 */
export function promoteDueQueuePostsToCreatorApproval(
  postIds: string[],
  notifiedAt: string
): number {
  const store = getStore();
  const requested = new Set(postIds);
  if (requested.size === 0) return 0;

  const eligible = store.queue.filter((post) =>
    requested.has(post.id) &&
    post.status === 'Ready' &&
    post.manualPublishState !== 'awaiting_creator' &&
    post.manualPublishState !== 'opened' &&
    post.manualPublishState !== 'confirmed' &&
    post.manualPublishState !== 'skipped'
  );
  if (eligible.length === 0) return 0;

  const eligibleIds = new Set(eligible.map((post) => post.id));
  const nextQueue = store.queue.map((post) =>
    eligibleIds.has(post.id)
      ? {
          ...post,
          manualPublishState: 'awaiting_creator' as const,
          manualPublishNotifiedAt: notifiedAt,
        }
      : post
  );

  const logs: PublishLogEntry[] = eligible.map((post) => ({
    id: `rem-${crypto.randomUUID().slice(0, 8)}`,
    postId: post.id,
    platform: post.platform,
    title: post.title,
    mode: 'manual',
    outcome: 'Held for Approval',
    detail: 'Background scheduler marked this Ready post for creator-confirmed publishing. No platform submission was performed.',
    timestamp: notifiedAt,
  }));
  // Queue promotion and its audit rows are one durable transaction.
  commitServerQueueAndLogs(nextQueue, logs);
  return eligible.length;
}

export function setServerQueue(next: ScheduledPost[]): ScheduledPost[] {
  const store = getStore();
  store.queue = [...next].slice(0, store.serverControl.maxQueueItems);
  persistStore(store);
  return [...store.queue];
}

export function addToServerQueue(items: ScheduledPost[]): ScheduledPost[] {
  const store = getStore();
  const existingIds = new Set(store.queue.map((p) => p.id));
  const fresh = items.filter((item) => !existingIds.has(item.id));
  const availableSlots = Math.max(0, store.serverControl.maxQueueItems - store.queue.length);
  store.queue = [...fresh.slice(0, availableSlots), ...store.queue];
  persistStore(store);
  return [...store.queue];
}

export function updateServerQueuePost(
  postId: string,
  patch: Partial<ScheduledPost>
): ScheduledPost[] {
  const store = getStore();
  store.queue = store.queue.map((item) =>
    item.id === postId ? { ...item, ...patch, id: item.id } : item
  );
  persistStore(store);
  return [...store.queue];
}

export function deleteServerQueuePost(postId: string): ScheduledPost[] {
  const store = getStore();
  store.queue = store.queue.filter((item) => item.id !== postId);
  persistStore(store);
  return [...store.queue];
}

export function getPublishLogs(): PublishLogEntry[] {
  return [...getStore().publishLogs];
}

export function appendPublishLogs(entries: PublishLogEntry[]): PublishLogEntry[] {
  const store = getStore();
  store.publishLogs = [...entries, ...store.publishLogs].slice(0, store.serverControl.publishLogRetention);
  persistStore(store);
  return [...store.publishLogs];
}

export function saveServerOAuthSession(session: ServerOAuthSession): void {
  const store = getStore();
  store.oauthSessions[session.platform] = session;
  setLocalConfigValues({ PULSECRAFT_OAUTH_SESSIONS: JSON.stringify(store.oauthSessions) });
}

export function removeServerOAuthSession(platform: SocialPlatform): void {
  const store = getStore();
  delete store.oauthSessions[platform];
  setLocalConfigValues({ PULSECRAFT_OAUTH_SESSIONS: JSON.stringify(store.oauthSessions) });
}

export function getServerOAuthSession(
  platform: SocialPlatform
): ServerOAuthSession | undefined {
  return getStore().oauthSessions[platform];
}

export function listSanitizedOAuthSessions(): Partial<
  Record<SocialPlatform, SanitizedOAuthSession>
> {
  const sessions = getStore().oauthSessions;
  const out: Partial<Record<SocialPlatform, SanitizedOAuthSession>> = {};
  for (const [key, value] of Object.entries(sessions)) {
    if (!value) continue;
    const p = key as SocialPlatform;
    out[p] = {
      platform: value.platform,
      accountHandle: value.accountHandle,
      scopes: value.scopes,
      connectedAt: value.connectedAt,
      expiresAt: value.expiresAt,
      hasAccessToken: value.hasAccessToken,
      hasRefreshToken: value.hasRefreshToken,
    };
  }
  return out;
}

export function saveDirectConnectorSession(
  session: DirectConnectorSession
): void {
  const store = getStore();
  store.directConnectors[session.platform] = session;
  setLocalConfigValues({ PULSECRAFT_DIRECT_CONNECTOR_SESSIONS: JSON.stringify(store.directConnectors) });
}

export function removeDirectConnectorSession(platform: SocialPlatform): void {
  const store = getStore();
  delete store.directConnectors[platform];
  setLocalConfigValues({ PULSECRAFT_DIRECT_CONNECTOR_SESSIONS: JSON.stringify(store.directConnectors) });
}

export function getDirectConnectorSession(
  platform: SocialPlatform
): DirectConnectorSession | undefined {
  return getStore().directConnectors[platform];
}

export function listSanitizedDirectConnectors(): Partial<
  Record<SocialPlatform, SanitizedDirectConnectorSession>
> {
  const connectors = getStore().directConnectors;
  const out: Partial<Record<SocialPlatform, SanitizedDirectConnectorSession>> =
    {};
  for (const [key, value] of Object.entries(connectors)) {
    if (!value) continue;
    const p = key as SocialPlatform;
    out[p] = {
      platform: value.platform,
      mode: value.mode,
      accountHandle: value.accountHandle,
      webhookUrl: value.webhookUrl,
      hasAccessToken: value.hasAccessToken,
      connectedAt: value.connectedAt,
    };
  }
  return out;
}
