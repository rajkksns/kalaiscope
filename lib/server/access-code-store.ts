import 'server-only';
import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'crypto';
import type { Queryable } from '@openmaic/storage/document/pg';

import { createLogger } from '@/lib/logger';
import {
  ACCESS_TOKEN_CLOCK_SKEW_SECONDS,
  parseAccessTokenTimestampMs,
} from './access-token-shared';

const log = createLogger('AccessCodeStore');

const SCRYPT_KEYLEN = 32;
const SCRYPT_SALT_BYTES = 16;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 } as const;
const CACHE_TTL_MS = 5_000;
const HEX_SALT_PATTERN = /^[0-9a-f]{16,}$/i;
const HEX_HASH_PATTERN = /^[0-9a-f]{64}$/i;

const GATE_ROW_SQL = `
  SELECT scrypt_salt, scrypt_hash, gate_version,
         (EXTRACT(EPOCH FROM updated_at) * 1000)::double precision AS updated_at_ms
    FROM kalaiscope_access_gate
   WHERE id = 'primary'
   LIMIT 1
`;

interface RawAccessGateRow extends Record<string, unknown> {
  scrypt_salt: unknown;
  scrypt_hash: unknown;
  gate_version: unknown;
  updated_at_ms: unknown;
}

export interface AccessGateRecord {
  scryptSalt: string;
  scryptHash: string;
  gateVersion: number;
  updatedAtMs: number;
}

export interface VerifyAccessCandidateResult {
  valid: boolean;
  source: 'database' | 'env';
  mintTimestampMs: number;
}

interface GateCacheEntry {
  connectionString: string;
  cachedAtMs: number;
  expiresAtMs: number;
  record: AccessGateRecord | null;
}

interface GateStoreState {
  cachedGate: GateCacheEntry | null;
  inFlightLookup: { connectionString: string; promise: Promise<AccessGateRecord | null> } | null;
}

const GATE_STORE_STATE_KEY = Symbol.for('openmaic.access-code-store.state');
const globalStoreRoot = globalThis as typeof globalThis & {
  [key: symbol]: GateStoreState | undefined;
};
const storeState = (globalStoreRoot[GATE_STORE_STATE_KEY] ??= {
  cachedGate: null,
  inFlightLookup: null,
});

/** Thrown when the database-backed access gate is configured or corrupt but unreachable. */
export class AccessGateUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccessGateUnavailableError';
  }
}

/** Clear the short-lived in-process cache of the database access-gate row. */
export function resetAccessCodeStoreCacheForTests(): void {
  storeState.cachedGate = null;
  storeState.inFlightLookup = null;
}

function deriveScryptKey(code: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(code, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS, (error, derivedKey) => {
      if (error) reject(error);
      else resolve(derivedKey);
    });
  });
}

function isValidSaltHex(saltHex: string): boolean {
  return HEX_SALT_PATTERN.test(saltHex) && saltHex.length % 2 === 0;
}

/** Generate a fresh 16-byte salt and 32-byte scrypt digest encoded as lowercase hex. */
export async function hashAccessCode(code: string): Promise<{ saltHex: string; hashHex: string }> {
  const salt = randomBytes(SCRYPT_SALT_BYTES);
  const derived = await deriveScryptKey(code, salt);
  return {
    saltHex: salt.toString('hex'),
    hashHex: derived.toString('hex'),
  };
}

/** Constant-time scrypt verification against hex-encoded salt and hash values. */
export async function verifyHashedAccessCode(
  candidate: string,
  saltHex: string,
  hashHex: string,
): Promise<boolean> {
  if (!candidate || !isValidSaltHex(saltHex) || !HEX_HASH_PATTERN.test(hashHex)) {
    return false;
  }

  const salt = Buffer.from(saltHex, 'hex');
  const expected = Buffer.from(hashHex, 'hex');
  const derived = await deriveScryptKey(candidate, salt);

  return derived.length === expected.length && timingSafeEqual(derived, expected);
}

/** Ephemeral-key HMAC comparison avoids leaking secret byte length on mismatch. */
function verifyConstantTimeString(candidate: string, expected: string): boolean {
  const ephemeralKey = randomBytes(32);
  const digestA = createHmac('sha256', ephemeralKey).update(candidate, 'utf8').digest();
  const digestB = createHmac('sha256', ephemeralKey).update(expected, 'utf8').digest();
  return timingSafeEqual(digestA, digestB);
}

function extractPgErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    const code = (error as { code?: unknown }).code;
    return typeof code === 'string' ? code : undefined;
  }
  return undefined;
}

function parseFiniteColumn(raw: unknown): number {
  if (typeof raw === 'number') return raw;
  if (typeof raw === 'string' && raw.trim() !== '') return Number(raw);
  return Number.NaN;
}

function parseGateRow(row: RawAccessGateRow | undefined): AccessGateRecord | null {
  if (!row) return null;
  if (
    typeof row.scrypt_salt !== 'string' ||
    !isValidSaltHex(row.scrypt_salt) ||
    typeof row.scrypt_hash !== 'string' ||
    !HEX_HASH_PATTERN.test(row.scrypt_hash)
  ) {
    throw new AccessGateUnavailableError('Malformed access gate digest');
  }
  const updatedAtMs = parseFiniteColumn(row.updated_at_ms);
  const gateVersion = parseFiniteColumn(row.gate_version);
  if (
    !Number.isFinite(updatedAtMs) ||
    updatedAtMs <= 0 ||
    !Number.isInteger(gateVersion) ||
    gateVersion < 1
  ) {
    throw new AccessGateUnavailableError('Malformed access gate metadata');
  }
  return {
    scryptSalt: row.scrypt_salt,
    scryptHash: row.scrypt_hash,
    gateVersion,
    updatedAtMs,
  };
}

async function queryGateRow(runner: Queryable): Promise<AccessGateRecord | null> {
  try {
    const result = await runner.query<RawAccessGateRow>(GATE_ROW_SQL);
    return parseGateRow(result.rows[0]);
  } catch (error) {
    if (error instanceof AccessGateUnavailableError) throw error;
    const code = extractPgErrorCode(error);
    if (code === '42P01') return null;
    log.warn('Failed to query kalaiscope_access_gate', { code: code ?? 'UNKNOWN' });
    throw new AccessGateUnavailableError('Access gate database query failed');
  }
}

async function fetchGateRowFromPool(databaseUrl: string): Promise<AccessGateRecord | null> {
  let pool: Queryable;
  try {
    const { getServerPersistenceProvider } = await import('@/lib/persistence/server-provider');
    const provider = await getServerPersistenceProvider(databaseUrl);
    pool = provider.pool as unknown as Queryable;
  } catch (error) {
    const code = extractPgErrorCode(error);
    log.warn('Failed to initialize persistence pool for access gate', {
      code: code ?? (error instanceof Error ? error.name : 'UNKNOWN'),
    });
    throw new AccessGateUnavailableError('Access gate persistence unavailable');
  }

  const record = await queryGateRow(pool);
  const fetchedAt = Date.now();
  const staleVersion =
    storeState.cachedGate &&
    storeState.cachedGate.connectionString === databaseUrl &&
    storeState.cachedGate.record &&
    record &&
    record.gateVersion < storeState.cachedGate.record.gateVersion;
  if (!staleVersion) {
    storeState.cachedGate = {
      connectionString: databaseUrl,
      cachedAtMs: fetchedAt,
      expiresAtMs: fetchedAt + CACHE_TTL_MS,
      record,
    };
  }
  return record;
}

async function loadAccessGateRow(queryable?: Queryable): Promise<AccessGateRecord | null> {
  if (queryable) return queryGateRow(queryable);

  const databaseUrl = process.env.DATABASE_URL?.trim();
  if (!databaseUrl) {
    storeState.cachedGate = null;
    return null;
  }

  const now = Date.now();
  if (
    storeState.cachedGate &&
    storeState.cachedGate.connectionString === databaseUrl &&
    now >= storeState.cachedGate.cachedAtMs &&
    now < storeState.cachedGate.expiresAtMs
  ) {
    return storeState.cachedGate.record;
  }

  if (storeState.inFlightLookup && storeState.inFlightLookup.connectionString === databaseUrl) {
    return storeState.inFlightLookup.promise;
  }

  const lookupPromise = fetchGateRowFromPool(databaseUrl).finally(() => {
    if (storeState.inFlightLookup?.promise === lookupPromise) {
      storeState.inFlightLookup = null;
    }
  });
  storeState.inFlightLookup = { connectionString: databaseUrl, promise: lookupPromise };
  return lookupPromise;
}

/**
 * Verify `candidate` against the database override in `kalaiscope_access_gate`
 * when present, falling back to `envAccessCode` only when no override table
 * or row exists. Fails closed on database errors or excessive clock skew.
 */
export async function verifyAccessCodeCandidate(
  candidate: string,
  envAccessCode: string | undefined,
  queryable?: Queryable,
  nowMs: number = Date.now(),
): Promise<VerifyAccessCandidateResult> {
  const gate = await loadAccessGateRow(queryable);
  if (gate) {
    if (gate.updatedAtMs - nowMs > ACCESS_TOKEN_CLOCK_SKEW_SECONDS * 1000) {
      log.warn('kalaiscope_access_gate timestamp leads server clock beyond skew allowance');
      throw new AccessGateUnavailableError('Access gate clock skew exceeds allowed window');
    }
    const valid = await verifyHashedAccessCode(candidate, gate.scryptSalt, gate.scryptHash);
    return {
      valid,
      source: 'database',
      mintTimestampMs: Math.max(nowMs, Math.ceil(gate.updatedAtMs)),
    };
  }

  const valid = Boolean(envAccessCode) && verifyConstantTimeString(candidate, envAccessCode!);
  return {
    valid,
    source: 'env',
    mintTimestampMs: nowMs,
  };
}

/**
 * Reject tokens minted before the latest database access-code rotation so
 * stale cookies trigger re-authentication without waiting for TTL expiry.
 */
export async function isAccessTokenFreshForGate(
  token: string,
  queryable?: Queryable,
  nowMs: number = Date.now(),
): Promise<boolean> {
  const timestampMs = parseAccessTokenTimestampMs(token, nowMs);
  if (timestampMs === null) return false;

  const gate = await loadAccessGateRow(queryable);
  if (!gate) return true;

  return timestampMs >= Math.ceil(gate.updatedAtMs);
}
