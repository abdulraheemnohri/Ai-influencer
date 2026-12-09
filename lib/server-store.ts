import {
  DEFAULT_PROJECT_CONFIG,\n  DEFAULT_PLATFORM_AUTHS,
  DEFAULT_SCHEDULED_POSTS,
  type DirectConnectorMode,
  type PlatformAuthRecord,\n  type ProjectControlConfig,
  type PublishLogEntry,
  type ScheduledPost,
  type SocialPlatform,
} from '@/lib/studio-types';
import { readPersistedSchedulerState, writePersistedSchedulerState } from '@/lib/scheduler-persistence';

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
  projectConfig: ProjectControlConfig;\n  platformAuths: PlatformAuthRecord[];
}

const globalForStore = globalThis as unknown as {
  __pulsecraftServerStore?: PulseCraftServerState;
};

function persistStore(store: PulseCraftServerState): void {
  // OAuth tokens and direct-connector credentials are deliberately excluded.
  writePersistedSchedulerState({
    queue: store.queue,
    publishLogs: store.publishLogs,
    projectConfig: store.projectConfig,\n    platformAuths: store.platformAuths,
  });
}

function getStore(): PulseCraftServerState {
  if (!globalForStore.__pulsecraftServerStore) {
    const persisted = readPersistedSchedulerState();
    globalForStore.__pulsecraftServerStore = {
      queue: Array.isArray(persisted?.queue) ? persisted.queue : [...DEFAULT_SCHEDULED_POSTS],
      publishLogs: Array.isArray(persisted?.publishLogs) ? persisted.publishLogs : [],
      platformAuths: Array.isArray(persisted?.platformAuths) ? persisted.platformAuths : DEFAULT_PLATFORM_AUTHS.map((item) => ({ ...item, scopes: [...item.scopes], availableScopes: item.availableScopes ? [...item.availableScopes] : undefined })),\n      oauthSessions: {},
      directConnectors: {},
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

export function getServerPlatformAuths(): PlatformAuthRecord[] {\n  return getStore().platformAuths.map((item) => ({ ...item, scopes: [...item.scopes], availableScopes: item.availableScopes ? [...item.availableScopes] : undefined }));\n}\n\nexport function setServerPlatformAuths(next: PlatformAuthRecord[]): PlatformAuthRecord[] {\n  const store = getStore();\n  // Connector URLs and credentials are not part of workspace policy persistence.\n  store.platformAuths = next.map((item) => ({ ...item, webhookUrl: undefined, scopes: [...item.scopes], availableScopes: item.availableScopes ? [...item.availableScopes] : undefined }));\n  persistStore(store);\n  return getServerPlatformAuths();\n}\n\nexport function getServerProjectConfig(): ProjectControlConfig {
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

export function setServerQueue(next: ScheduledPost[]): ScheduledPost[] {
  const store = getStore();
  store.queue = [...next];
  persistStore(store);
  return [...store.queue];
}

export function addToServerQueue(items: ScheduledPost[]): ScheduledPost[] {
  const store = getStore();
  const existingIds = new Set(store.queue.map((p) => p.id));
  const fresh = items.filter((item) => !existingIds.has(item.id));
  store.queue = [...fresh, ...store.queue];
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
  store.publishLogs = [...entries, ...store.publishLogs].slice(0, 50);
  persistStore(store);
  return [...store.publishLogs];
}

export function saveServerOAuthSession(session: ServerOAuthSession): void {
  const store = getStore();
  store.oauthSessions[session.platform] = session;
}

export function removeServerOAuthSession(platform: SocialPlatform): void {
  const store = getStore();
  delete store.oauthSessions[platform];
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
}

export function removeDirectConnectorSession(platform: SocialPlatform): void {
  const store = getStore();
  delete store.directConnectors[platform];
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
