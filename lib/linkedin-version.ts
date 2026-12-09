export const DEFAULT_LINKEDIN_API_VERSION = '202611';

export function resolveLinkedInApiVersion(
  configured: string | undefined,
  fallback = DEFAULT_LINKEDIN_API_VERSION,
): string {
  const value = configured?.trim();
  return value && /^20\d{4}$/.test(value) ? value : fallback;
}
