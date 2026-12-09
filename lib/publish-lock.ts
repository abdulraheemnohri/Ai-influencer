const lockGlobal = globalThis as typeof globalThis & {
  __pulsecraftPublishLocks?: Set<string>;
};

export interface PublishLockLease {
  ids: string[];
  release: () => void;
}

/**
 * Process-local idempotency guard for external publish requests.
 * The JSON-backed store is single-instance by design, so this lock is also
 * process-local; clustered deployments must use a shared database/lock.
 */
export function tryAcquirePublishLocks(ids: string[]): PublishLockLease | null {
  const uniqueIds = [...new Set(ids.map((id) => id.trim()).filter(Boolean))];
  if (uniqueIds.length === 0) return null;

  const locks = lockGlobal.__pulsecraftPublishLocks ??
    (lockGlobal.__pulsecraftPublishLocks = new Set<string>());

  if (uniqueIds.some((id) => locks.has(id))) return null;
  uniqueIds.forEach((id) => locks.add(id));

  let released = false;
  return {
    ids: uniqueIds,
    release: () => {
      if (released) return;
      released = true;
      uniqueIds.forEach((id) => locks.delete(id));
    },
  };
}

export function isPublishLocked(postId: string): boolean {
  return lockGlobal.__pulsecraftPublishLocks?.has(postId) ?? false;
}
