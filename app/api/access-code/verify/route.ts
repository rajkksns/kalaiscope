import { cookies } from 'next/headers';
import { apiError, apiSuccess } from '@/lib/server/api-response';
import { ACCESS_TOKEN_MAX_AGE_SECONDS } from '@/lib/server/access-token-shared';
import { createAccessToken } from '@/lib/server/access-token';
import {
  AccessGateUnavailableError,
  verifyAccessCodeCandidate,
} from '@/lib/server/access-code-store';
import { accessCodeAttemptLimiter } from '@/lib/server/attempt-limiter';
import { clientIdentity, isTrustedProxyIdentity } from '@/lib/server/client-identity';
import { warnIfAccessCodeIsShort } from '@/lib/server/access-code-warning';
import { cookiesAreSecure } from '@/lib/server/cookie-secure';

const ACCESS_CODE_MAX_CANDIDATE_LENGTH = 1024;

/**
 * Pull the candidate code out of an already-parsed JSON body. Rejects empty,
 * non-string, or oversized candidates before hashing.
 */
function readCandidateCode(body: unknown): string | null {
  if (typeof body !== 'object' || body === null) return null;
  const candidate = (body as { code?: unknown }).code;
  if (
    typeof candidate !== 'string' ||
    candidate.length === 0 ||
    candidate.length > ACCESS_CODE_MAX_CANDIDATE_LENGTH
  ) {
    return null;
  }
  return candidate;
}

async function setAccessCodeCookie(accessCode: string, mintTimestampMs: number): Promise<void> {
  const token = createAccessToken(accessCode, mintTimestampMs);
  const cookieStore = await cookies();
  cookieStore.set('openmaic_access', token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: ACCESS_TOKEN_MAX_AGE_SECONDS,
    secure: cookiesAreSecure(),
  });
}

export async function POST(request: Request) {
  const accessCode = process.env.ACCESS_CODE;
  if (!accessCode) {
    return apiSuccess({ valid: true });
  }

  warnIfAccessCodeIsShort(accessCode);
  const trusted = isTrustedProxyIdentity();
  const identity = clientIdentity(request);
  const limit = accessCodeAttemptLimiter.consume(identity, trusted);
  if (limit.limited) {
    const response = apiError('RATE_LIMITED', 429, 'Too many access-code attempts');
    response.headers.set('Retry-After', String(limit.retryAfterSeconds));
    return response;
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError('INVALID_REQUEST', 400, 'Invalid JSON body');
  }

  const candidate = readCandidateCode(body);
  if (candidate === null) {
    return apiError('INVALID_REQUEST', 401, 'Invalid access code');
  }

  let verification;
  try {
    verification = await verifyAccessCodeCandidate(candidate, accessCode);
  } catch (error) {
    if (error instanceof AccessGateUnavailableError) {
      return apiError('INTERNAL_ERROR', 503, 'Access verification temporarily unavailable');
    }
    throw error;
  }

  if (!verification.valid) {
    return apiError('INVALID_REQUEST', 401, 'Invalid access code');
  }

  accessCodeAttemptLimiter.recordSuccess(identity, trusted);
  await setAccessCodeCookie(accessCode, verification.mintTimestampMs);
  return apiSuccess({ valid: true });
}
