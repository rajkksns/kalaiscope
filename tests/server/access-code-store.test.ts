import { createHmac } from 'crypto';
import type { Queryable, QueryResult } from '@openmaic/storage/document/pg';
import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ACCESS_TOKEN_CLOCK_SKEW_SECONDS,
  ACCESS_TOKEN_MAX_AGE_MS,
  parseAccessTokenTimestampMs,
  resolveAccessTokenSigningKey,
} from '@/lib/server/access-token-shared';
import { createAccessToken, verifyAccessToken } from '@/lib/server/access-token';
import { verifyAccessTokenEdge } from '@/lib/server/access-token-edge';
import {
  AccessGateUnavailableError,
  hashAccessCode,
  isAccessTokenFreshForGate,
  resetAccessCodeStoreCacheForTests,
  verifyAccessCodeCandidate,
  verifyHashedAccessCode,
} from '@/lib/server/access-code-store';
import { authenticateRequestOwner } from '@/lib/server/identity/with-owner';

const mocks = vi.hoisted(() => ({
  cookieGet: vi.fn<(name: string) => { value: string } | undefined>(),
  cookieSet: vi.fn(),
  getServerPersistenceProvider: vi.fn(),
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: mocks.cookieGet,
    set: mocks.cookieSet,
  }),
}));

vi.mock('@/lib/persistence/server-provider', () => ({
  getServerPersistenceProvider: mocks.getServerPersistenceProvider,
}));

function makeQueryable(
  impl: (
    text: string,
    values?: unknown[],
  ) => Promise<{ rows: Array<Record<string, unknown>> }>,
): Queryable {
  return {
    query: async <TRow extends Record<string, unknown>>(text: string, values?: unknown[]) =>
      (await impl(text, values)) as unknown as QueryResult<TRow>,
  };
}

describe('access-token-shared & edge crypto', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('returns accessCode unchanged when epoch and instance secret are absent', () => {
    delete process.env.KALAISCOPE_ACCESS_EPOCH;
    delete process.env.OPENMAIC_SECRET_KEY;
    expect(resolveAccessTokenSigningKey('old-secret')).toBe('old-secret');
    expect(resolveAccessTokenSigningKey('old-secret', '  ', '  ')).toBe('old-secret');
  });

  it('incorporates epoch and instance secret cleanly', () => {
    expect(resolveAccessTokenSigningKey('old-secret', ' 2026-12-28-v2 ', ' inst-key ')).toBe(
      'old-secret\0epoch:2026-12-28-v2\0secret:inst-key',
    );
  });

  it('rejects tokens minted without matching epoch or OPENMAIC_SECRET_KEY in Node & Edge', async () => {
    const nowMs = Date.now();
    const rawTs = String(nowMs);
    const oldSig = createHmac('sha256', 'shared-env-secret').update(rawTs).digest('hex');
    const oldToken = `${rawTs}.${oldSig}`;

    vi.stubEnv('KALAISCOPE_ACCESS_EPOCH', '2026-12-28-v2');
    vi.stubEnv('OPENMAIC_SECRET_KEY', 'server-only-instance-secret');

    expect(verifyAccessToken(oldToken, 'shared-env-secret')).toBe(false);
    await expect(verifyAccessTokenEdge(oldToken, 'shared-env-secret')).resolves.toBe(false);

    const freshToken = createAccessToken('shared-env-secret', nowMs);
    expect(verifyAccessToken(freshToken, 'shared-env-secret')).toBe(true);
    await expect(verifyAccessTokenEdge(freshToken, 'shared-env-secret')).resolves.toBe(true);
    await expect(verifyAccessTokenEdge(freshToken, '')).resolves.toBe(false);
  });

  it('parses valid timestamps and rejects malformed, expired, or future-skewed tokens', () => {
    const nowMs = 1_798_431_000_000;
    expect(parseAccessTokenTimestampMs(`${nowMs}.abcdef`, nowMs)).toBe(nowMs);
    expect(parseAccessTokenTimestampMs('no-dot', nowMs)).toBeNull();
    expect(parseAccessTokenTimestampMs('not-a-number.abcdef', nowMs)).toBeNull();
    expect(
      parseAccessTokenTimestampMs(`${nowMs - ACCESS_TOKEN_MAX_AGE_MS - 1}.abcdef`, nowMs),
    ).toBeNull();
    expect(
      parseAccessTokenTimestampMs(
        `${nowMs + ACCESS_TOKEN_CLOCK_SKEW_SECONDS * 1000 + 1}.abcdef`,
        nowMs,
      ),
    ).toBeNull();
  });
});

describe('salted scrypt hashing helpers', () => {
  it('matches exact code and rejects wrong codes and malformed salt/hash formats', async () => {
    const { saltHex, hashHex } = await hashAccessCode('test-db-access-code');

    await expect(verifyHashedAccessCode('test-db-access-code', saltHex, hashHex)).resolves.toBe(true);
    await expect(verifyHashedAccessCode('', saltHex, hashHex)).resolves.toBe(false);
    await expect(verifyHashedAccessCode('test-db-access-code ', saltHex, hashHex)).resolves.toBe(
      false,
    );
    await expect(verifyHashedAccessCode('TEST-DB-ACCESS-CODE', saltHex, hashHex)).resolves.toBe(
      false,
    );
    await expect(verifyHashedAccessCode('wrong_code', saltHex, hashHex)).resolves.toBe(false);
    await expect(verifyHashedAccessCode('test-db-access-code', 'not-hex', hashHex)).resolves.toBe(
      false,
    );
    await expect(verifyHashedAccessCode('test-db-access-code', 'abc', hashHex)).resolves.toBe(
      false,
    );
    await expect(verifyHashedAccessCode('test-db-access-code', 'ab'.repeat(8) + 'a', hashHex)).resolves.toBe(
      false,
    );
    await expect(verifyHashedAccessCode('test-db-access-code', saltHex, hashHex.slice(0, 62))).resolves.toBe(
      false,
    );
  });
});

describe('verifyAccessCodeCandidate & parseGateRow', () => {
  beforeEach(() => {
    resetAccessCodeStoreCacheForTests();
    mocks.getServerPersistenceProvider.mockReset();
    delete process.env.DATABASE_URL;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
  });

  it('uses constant-time env comparison with zero DB calls when DATABASE_URL is unset', async () => {
    const match = await verifyAccessCodeCandidate('env-only-code', 'env-only-code');
    const diffLen = await verifyAccessCodeCandidate('short', 'env-only-code');
    const emptyEnv = await verifyAccessCodeCandidate('env-only-code', '');

    expect(match).toMatchObject({ valid: true, source: 'env' });
    expect(diffLen).toMatchObject({ valid: false, source: 'env' });
    expect(emptyEnv).toMatchObject({ valid: false, source: 'env' });
    expect(mocks.getServerPersistenceProvider).not.toHaveBeenCalled();
  });

  it('falls back to envAccessCode on Postgres 42P01 or empty gate table', async () => {
    const missingTable = makeQueryable(async () => {
      const err = new Error('relation "kalaiscope_access_gate" does not exist') as Error & {
        code?: string;
      };
      err.code = '42P01';
      throw err;
    });
    const emptyRows = makeQueryable(async () => ({ rows: [] }));

    await expect(verifyAccessCodeCandidate('legacy-env', 'legacy-env', missingTable)).resolves.toMatchObject({
      valid: true,
      source: 'env',
    });
    await expect(verifyAccessCodeCandidate('test-db-access-code', 'legacy-env', missingTable)).resolves.toMatchObject({
      valid: false,
      source: 'env',
    });
    await expect(verifyAccessCodeCandidate('legacy-env', 'legacy-env', emptyRows)).resolves.toMatchObject({
      valid: true,
      source: 'env',
    });
  });

  it('accepts DB-hashed code, rejects legacy envAccessCode, and aligns mintTimestampMs', async () => {
    const { saltHex, hashHex } = await hashAccessCode('test-db-access-code');
    const updatedAtMs = Date.now() + 200;
    const db = makeQueryable(async () => ({
      rows: [
        {
          scrypt_salt: saltHex,
          scrypt_hash: hashHex,
          gate_version: 2,
          updated_at_ms: updatedAtMs,
        },
      ],
    }));

    const accepted = await verifyAccessCodeCandidate('test-db-access-code', 'legacy-env-secret', db);
    const rejectedLegacy = await verifyAccessCodeCandidate('legacy-env-secret', 'legacy-env-secret', db);

    expect(accepted).toMatchObject({ valid: true, source: 'database' });
    expect(accepted.mintTimestampMs).toBeGreaterThanOrEqual(Math.ceil(updatedAtMs));
    expect(rejectedLegacy).toMatchObject({ valid: false, source: 'database' });
  });

  it('fails closed on DB errors, cold pool failures, malformed rows, and excessive clock skew', async () => {
    const { saltHex, hashHex } = await hashAccessCode('test-db-access-code');

    const dbErr = makeQueryable(async () => {
      const err = new Error('connection reset') as Error & { code?: string };
      err.code = '08006';
      throw err;
    });
    await expect(verifyAccessCodeCandidate('legacy', 'legacy', dbErr)).rejects.toBeInstanceOf(
      AccessGateUnavailableError,
    );

    const nullTs = makeQueryable(async () => ({
      rows: [{ scrypt_salt: saltHex, scrypt_hash: hashHex, gate_version: 1, updated_at_ms: null }],
    }));
    await expect(verifyAccessCodeCandidate('test-db-access-code', 'legacy', nullTs)).rejects.toBeInstanceOf(
      AccessGateUnavailableError,
    );

    const zeroVersion = makeQueryable(async () => ({
      rows: [{ scrypt_salt: saltHex, scrypt_hash: hashHex, gate_version: 0, updated_at_ms: Date.now() }],
    }));
    await expect(isAccessTokenFreshForGate(`${Date.now()}.abcdef`, zeroVersion)).rejects.toBeInstanceOf(
      AccessGateUnavailableError,
    );

    const futureSkewed = makeQueryable(async () => ({
      rows: [
        {
          scrypt_salt: saltHex,
          scrypt_hash: hashHex,
          gate_version: 1,
          updated_at_ms: Date.now() + (ACCESS_TOKEN_CLOCK_SKEW_SECONDS + 30) * 1000,
        },
      ],
    }));
    await expect(
      verifyAccessCodeCandidate('test-db-access-code', 'legacy', futureSkewed),
    ).rejects.toBeInstanceOf(AccessGateUnavailableError);

    vi.stubEnv('DATABASE_URL', 'postgres://user:pass@localhost:5432/db');
    mocks.getServerPersistenceProvider.mockRejectedValue(new Error('connect ECONNREFUSED'));
    await expect(verifyAccessCodeCandidate('legacy', 'legacy')).rejects.toBeInstanceOf(
      AccessGateUnavailableError,
    );
  });

  it('caches gate rows for 5s, invalidates on expiry, URL change, and backward clock step', async () => {
    vi.useFakeTimers();
    const baseMs = 1_798_431_000_000;
    vi.setSystemTime(baseMs);

    const codeOne = await hashAccessCode('first-code');
    const codeTwo = await hashAccessCode('second-code');
    let queryCount = 0;
    let activeHash = codeOne;
    let activeVersion = 1;

    mocks.getServerPersistenceProvider.mockResolvedValue({
      pool: makeQueryable(async () => {
        queryCount += 1;
        return {
          rows: [
            {
              scrypt_salt: activeHash.saltHex,
              scrypt_hash: activeHash.hashHex,
              gate_version: activeVersion,
              updated_at_ms: baseMs - 1000,
            },
          ],
        };
      }),
    });

    vi.stubEnv('DATABASE_URL', 'postgres://user:pass@localhost:5432/db_a');

    expect((await verifyAccessCodeCandidate('first-code', 'env')).valid).toBe(true);
    expect((await verifyAccessCodeCandidate('first-code', 'env')).valid).toBe(true);
    expect(queryCount).toBe(1);

    // Backward clock step invalidates the warm cache immediately.
    activeHash = codeTwo;
    activeVersion = 2;
    vi.setSystemTime(baseMs - 100);
    expect((await verifyAccessCodeCandidate('second-code', 'env')).valid).toBe(true);
    expect(queryCount).toBe(2);

    // Expiry after 5s triggers a fresh query.
    vi.setSystemTime(baseMs + 5_000);
    expect((await verifyAccessCodeCandidate('second-code', 'env')).valid).toBe(true);
    expect(queryCount).toBe(3);

    // Changing DATABASE_URL bypasses previous connection's cache.
    vi.stubEnv('DATABASE_URL', 'postgres://user:pass@localhost:5432/db_b');
    expect((await verifyAccessCodeCandidate('second-code', 'env')).valid).toBe(true);
    expect(queryCount).toBe(4);
  });
});

describe('isAccessTokenFreshForGate', () => {
  beforeEach(() => {
    resetAccessCodeStoreCacheForTests();
    delete process.env.DATABASE_URL;
  });

  it('rejects tokens older than ceil(updated_at_ms) and accepts current/newer tokens', async () => {
    const gateMs = Date.now();
    const { saltHex, hashHex } = await hashAccessCode('test-db-access-code');
    const db = makeQueryable(async () => ({
      rows: [
        {
          scrypt_salt: saltHex,
          scrypt_hash: hashHex,
          gate_version: 1,
          updated_at_ms: gateMs + 0.75,
        },
      ],
    }));

    await expect(isAccessTokenFreshForGate(`${gateMs}.abcdef`, db)).resolves.toBe(false);
    await expect(isAccessTokenFreshForGate(`${gateMs + 1}.abcdef`, db)).resolves.toBe(true);
    await expect(isAccessTokenFreshForGate(`${gateMs + 100}.abcdef`, db)).resolves.toBe(true);
  });

  it('returns true when no DB override row exists', async () => {
    const db = makeQueryable(async () => ({ rows: [] }));
    await expect(isAccessTokenFreshForGate(`${Date.now()}.abcdef`, db)).resolves.toBe(true);
  });
});

describe('access-code HTTP routes & Node owner freshness guard', () => {
  beforeEach(() => {
    resetAccessCodeStoreCacheForTests();
    mocks.cookieGet.mockReset();
    mocks.cookieSet.mockReset();
    mocks.getServerPersistenceProvider.mockReset();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('POST /api/access-code/verify handles valid, invalid, oversized, and 503 DB failure paths', async () => {
    const { saltHex, hashHex } = await hashAccessCode('test-db-access-code');
    const updatedAtMs = Date.now();
    mocks.getServerPersistenceProvider.mockResolvedValue({
      pool: makeQueryable(async () => ({
        rows: [
          {
            scrypt_salt: saltHex,
            scrypt_hash: hashHex,
            gate_version: 1,
            updated_at_ms: updatedAtMs,
          },
        ],
      })),
    });

    vi.stubEnv('ACCESS_CODE', 'legacy-env-secret');
    vi.stubEnv('DATABASE_URL', 'postgres://user:pass@localhost:5432/db');
    vi.stubEnv('KALAISCOPE_ACCESS_EPOCH', '2026-12-28-v2');
    vi.stubEnv('OPENMAIC_SECRET_KEY', 'server-secret');

    vi.resetModules();
    const { POST } = await import('@/app/api/access-code/verify/route');

    const legacyRes = await POST(
      new NextRequest('http://localhost/api/access-code/verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: 'legacy-env-secret' }),
      }),
    );
    expect(legacyRes.status).toBe(401);

    const oversizedRes = await POST(
      new NextRequest('http://localhost/api/access-code/verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: 'x'.repeat(2048) }),
      }),
    );
    expect(oversizedRes.status).toBe(401);

    const okRes = await POST(
      new NextRequest('http://localhost/api/access-code/verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: 'test-db-access-code' }),
      }),
    );
    expect(okRes.status).toBe(200);
    expect(mocks.cookieSet).toHaveBeenCalledTimes(1);
    const [cookieName, mintedToken] = mocks.cookieSet.mock.calls[0];
    expect(cookieName).toBe('openmaic_access');
    expect(verifyAccessToken(mintedToken as string, 'legacy-env-secret')).toBe(true);

    resetAccessCodeStoreCacheForTests();
    mocks.getServerPersistenceProvider.mockRejectedValueOnce(new Error('db unreachable'));
    const outageRes = await POST(
      new NextRequest('http://localhost/api/access-code/verify', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ code: 'test-db-access-code' }),
      }),
    );
    expect(outageRes.status).toBe(503);
  });

  it('GET /api/access-code/status covers fresh, stale, wrong-epoch, disabled, and DB-error cases', async () => {
    const nowMs = Date.now();
    const { saltHex, hashHex } = await hashAccessCode('test-db-access-code');
    let rowUpdatedAtMs = nowMs + 5000;

    mocks.getServerPersistenceProvider.mockResolvedValue({
      pool: makeQueryable(async () => ({
        rows: [
          {
            scrypt_salt: saltHex,
            scrypt_hash: hashHex,
            gate_version: 2,
            updated_at_ms: rowUpdatedAtMs,
          },
        ],
      })),
    });

    vi.stubEnv('ACCESS_CODE', 'legacy-env-secret');
    vi.stubEnv('DATABASE_URL', 'postgres://user:pass@localhost:5432/db');
    vi.stubEnv('KALAISCOPE_ACCESS_EPOCH', '2026-12-28-v2');

    vi.resetModules();
    const { GET } = await import('@/app/api/access-code/status/route');

    // Stale token clears cookie cleanly and sets no-store.
    mocks.cookieGet.mockReturnValue({ value: createAccessToken('legacy-env-secret', nowMs) });
    const staleRes = await GET();
    expect(staleRes.headers.get('cache-control')).toBe('no-store');
    expect(staleRes.headers.get('set-cookie')).toContain('Max-Age=0');
    await expect(staleRes.json()).resolves.toEqual({
      success: true,
      enabled: true,
      authenticated: false,
    });

    // Wrong-epoch token also clears cookie cleanly.
    mocks.cookieGet.mockReturnValue({ value: `${nowMs}.${'a'.repeat(64)}` });
    const badRes = await GET();
    expect(badRes.headers.get('set-cookie')).toContain('Max-Age=0');
    await expect(badRes.json()).resolves.toEqual({
      success: true,
      enabled: true,
      authenticated: false,
    });

    // Fresh token succeeds without clearing cookie.
    resetAccessCodeStoreCacheForTests();
    rowUpdatedAtMs = nowMs - 1000;
    mocks.cookieGet.mockReturnValue({ value: createAccessToken('legacy-env-secret', nowMs) });
    const freshRes = await GET();
    expect(freshRes.headers.get('set-cookie')).toBeNull();
    await expect(freshRes.json()).resolves.toEqual({
      success: true,
      enabled: true,
      authenticated: true,
    });

    // DB error fails closed without clearing a valid cookie.
    resetAccessCodeStoreCacheForTests();
    mocks.getServerPersistenceProvider.mockRejectedValueOnce(new Error('db down'));
    const outageRes = await GET();
    expect(outageRes.headers.get('set-cookie')).toBeNull();
    await expect(outageRes.json()).resolves.toEqual({
      success: true,
      enabled: true,
      authenticated: false,
    });

    // Disabled when ACCESS_CODE is unset.
    delete process.env.ACCESS_CODE;
    const disabledRes = await GET();
    await expect(disabledRes.json()).resolves.toEqual({
      success: true,
      enabled: false,
      authenticated: false,
    });
  });

  it('authenticateRequestOwner rejects stale pre-rotation cookies on Node API routes', async () => {
    const nowMs = Date.now();
    const { saltHex, hashHex } = await hashAccessCode('test-db-access-code');
    mocks.getServerPersistenceProvider.mockResolvedValue({
      pool: makeQueryable(async () => ({
        rows: [
          {
            scrypt_salt: saltHex,
            scrypt_hash: hashHex,
            gate_version: 2,
            updated_at_ms: nowMs + 5000,
          },
        ],
      })),
    });

    vi.stubEnv('ACCESS_CODE', 'legacy-env-secret');
    vi.stubEnv('DATABASE_URL', 'postgres://user:pass@localhost:5432/db');
    vi.stubEnv('KALAISCOPE_ACCESS_EPOCH', '2026-12-28-v2');

    const staleToken = createAccessToken('legacy-env-secret', nowMs);
    const req = new NextRequest('http://localhost/api/stages', {
      headers: { cookie: `openmaic_access=${staleToken}` },
    });

    const outcome = await authenticateRequestOwner(req);
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.response.status).toBe(401);
      expect(outcome.response.headers.get('set-cookie')).toContain('Max-Age=0');
    }
  });
});
