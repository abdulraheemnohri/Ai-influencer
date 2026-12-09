import { timingSafeEqual } from 'node:crypto';

/** Validate the configured admin bearer token without leaking comparison timing. */
export function hasValidAdminToken(authorization: string | null): boolean {
  const expected = process.env.PULSECRAFT_ADMIN_TOKEN;
  const supplied = authorization?.replace(/^Bearer\s+/i, '');
  if (!expected || !supplied) return false;
  const expectedBytes = Buffer.from(expected);
  const suppliedBytes = Buffer.from(supplied);
  return expectedBytes.length === suppliedBytes.length &&
    timingSafeEqual(expectedBytes, suppliedBytes);
}
