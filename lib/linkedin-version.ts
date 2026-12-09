export const DEFAULT_LINKEDIN_API_VERSION = '202611';

export function resolveLinkedInApiVersion(
  configured: string | undefined,
  fallback = DEFAULT_LINKEDIN_API_VERSION,
): string {
  const value = configured?.trim();
  return value && /^20\d{2}(0[1-9]|1[0-2])$/.test(value) ? value : fallback;
}
