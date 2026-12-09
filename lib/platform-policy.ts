import type { PlatformAuthRecord } from '@/lib/studio-types';

/**
 * Merge editable workspace policy from an untrusted request into server-owned
 * platform records. Connection state and credentials can only be changed by
 * dedicated server-side connector flows.
 */
export function sanitizePlatformAuths(
  raw: unknown,
  current: PlatformAuthRecord[]
): PlatformAuthRecord[] | null {
  if (!Array.isArray(raw)) return null;

  const incoming = new Map<string, Record<string, unknown>>();
  for (const item of raw) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      const record = item as Record<string, unknown>;
      if (typeof record.platform === 'string') incoming.set(record.platform, record);
    }
  }

  const cap = (value: unknown, fallback: number | undefined) =>
    typeof value === 'number' && Number.isFinite(value)
      ? Math.max(0, Math.min(1000, Math.floor(value)))
      : fallback;
  const stringList = (value: unknown, fallback: string[]) =>
    Array.isArray(value)
      ? value.filter((entry): entry is string => typeof entry === 'string')
          .slice(0, 40).map((entry) => entry.slice(0, 120))
      : fallback;

  return current.map((existing) => {
    const update = incoming.get(existing.platform);
    if (!update) return existing;

    const approvalMode =
      update.approvalMode === 'Require Approval' ||
      update.approvalMode === 'Auto-Queue' ||
      update.approvalMode === 'Read-Only Monitor'
        ? update.approvalMode
        : existing.approvalMode;

    // Never accept client-asserted connected states.
    const status =
      update.status === 'Revoked' ||
      update.status === 'Needs App Keys' ||
      update.status === 'Delegated Workspace'
        ? update.status
        : existing.status;

    return {
      ...existing,
      status,
      approvalMode,
      accountHandle: typeof update.accountHandle === 'string'
        ? update.accountHandle.trim().slice(0, 80) : existing.accountHandle,
      roleOwner: typeof update.roleOwner === 'string'
        ? update.roleOwner.trim().slice(0, 80) : existing.roleOwner,
      scopes: stringList(update.scopes, existing.scopes),
      availableScopes: stringList(update.availableScopes, existing.availableScopes || []),
      dailyPostCap: cap(update.dailyPostCap, existing.dailyPostCap),
      hourlyReplyCap: cap(update.hourlyReplyCap, existing.hourlyReplyCap),
      allowWorkflowPublish: typeof update.allowWorkflowPublish === 'boolean'
        ? update.allowWorkflowPublish : existing.allowWorkflowPublish,
      allowEngagementReplies: typeof update.allowEngagementReplies === 'boolean'
        ? update.allowEngagementReplies : existing.allowEngagementReplies,
      webhookUrl: undefined,
      connectorMode: undefined,
    };
  });
}
