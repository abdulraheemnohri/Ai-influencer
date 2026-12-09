/**
 * Browser-origin guard for the live WebSocket endpoint.
 * Origin is a CSRF boundary, not a substitute for user authentication.
 */
export function isAllowedWebSocketOrigin(
  origin: string | undefined,
  allowedOrigins: string[],
  allowMissingOrigin = false,
): boolean {
  if (!origin) return allowMissingOrigin;
  let normalizedOrigin: string;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    normalizedOrigin = parsed.origin;
  } catch {
    return false;
  }

  const allowed = new Set<string>();
  for (const candidate of allowedOrigins) {
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
        allowed.add(parsed.origin);
      }
    } catch {
      // Ignore malformed configuration values rather than widening access.
    }
  }
  return allowed.has(normalizedOrigin);
}
