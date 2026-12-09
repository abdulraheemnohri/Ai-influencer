import { timingSafeEqual } from 'node:crypto';
import { getLocalConfigValue } from './local-vault';

/** Validate the configured admin bearer token without leaking comparison timing. */
export function hasValidAdminToken(authorization: string | null): boolean {
  let expected: string | undefined;
  try { expected = getLocalConfigValue('PULSECRAFT_ADMIN_TOKEN'); }
  catch { return false; }
  const match = authorization?.match(/^Bearer\s+(.+)$/i);
  const supplied = match?.[1];
  if (!expected || !supplied) return false;
  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  return expectedBytes.length === suppliedBytes.length &&
    timingSafeEqual(expectedBytes, suppliedBytes);
}
