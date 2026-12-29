/**
 * Client-safe Guest Portal submit helpers.
 * Keep Node crypto / email / blobs out of this module — React islands import it.
 */

export const IDEMPOTENCY_FIELD = 'idempotencyKey';

export function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function guestSubmitFingerprint(parts: Array<string | null | undefined>): string {
  return parts.map((part) => String(part ?? '').replace(/\s+/g, ' ').trim().toLowerCase()).join('\u0001');
}

export function nextIdempotencyKey(
  previous: { fingerprint: string; key: string } | null,
  fingerprint: string,
): { fingerprint: string; key: string } {
  if (previous && previous.fingerprint === fingerprint) return previous;
  return { fingerprint, key: newIdempotencyKey() };
}
