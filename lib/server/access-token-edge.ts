import {
  isAccessTokenSignatureFormatValid,
  isAccessTokenTimestampValid,
  resolveAccessTokenSigningKey,
} from './access-token-shared';

/**
 * Edge-compatible verifier for HMAC-signed access tokens.
 *
 * This lives outside `middleware.ts` so it can be unit tested without loading
 * the Next.js middleware entrypoint, and it deliberately uses only the Web
 * Crypto API (no `node:crypto`) so Edge middleware can import it.
 */

function toArrayBuffer(bytes: Uint8Array): ArrayBuffer {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return copy.buffer;
}

function hexToBytes(hex: string): Uint8Array {
  const bytes = new Uint8Array(hex.length / 2);
  for (let i = 0; i < bytes.length; i += 1) {
    bytes[i] = Number.parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return bytes;
}

/** Verify an HMAC-signed token using Web Crypto API (Edge-compatible). */
export async function verifyAccessTokenEdge(token: string, accessCode: string): Promise<boolean> {
  if (!accessCode) return false;

  const dotIndex = token.indexOf('.');
  if (dotIndex === -1) return false;

  const timestamp = token.substring(0, dotIndex);
  const signature = token.substring(dotIndex + 1);

  if (!isAccessTokenTimestampValid(timestamp)) return false;
  if (!isAccessTokenSignatureFormatValid(signature)) return false;

  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    toArrayBuffer(encoder.encode(resolveAccessTokenSigningKey(accessCode))),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['verify'],
  );

  return crypto.subtle.verify(
    'HMAC',
    key,
    toArrayBuffer(hexToBytes(signature)),
    toArrayBuffer(encoder.encode(timestamp)),
  );
}
