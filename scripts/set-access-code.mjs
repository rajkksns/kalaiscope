import { randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Pool } from 'pg';

const SCRYPT_KEYLEN = 32;
const SCRYPT_SALT_BYTES = 16;
const SCRYPT_OPTIONS = { N: 16384, r: 8, p: 1 };

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS kalaiscope_access_gate (
  id TEXT PRIMARY KEY CHECK (id = 'primary'),
  scrypt_salt TEXT NOT NULL,
  scrypt_hash TEXT NOT NULL,
  gate_version INTEGER NOT NULL DEFAULT 1,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE kalaiscope_access_gate ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE kalaiscope_access_gate FROM PUBLIC;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE kalaiscope_access_gate FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE kalaiscope_access_gate FROM authenticated;
  END IF;
END
$$;
`;

const UPSERT_SQL = `
INSERT INTO kalaiscope_access_gate (id, scrypt_salt, scrypt_hash, gate_version, updated_at)
VALUES ('primary', $1, $2, 1, NOW())
ON CONFLICT (id) DO UPDATE SET
  scrypt_salt = EXCLUDED.scrypt_salt,
  scrypt_hash = EXCLUDED.scrypt_hash,
  gate_version = kalaiscope_access_gate.gate_version + 1,
  updated_at = NOW()
RETURNING gate_version, updated_at;
`;

function deriveKey(code, salt) {
  return new Promise((resolveKey, rejectKey) => {
    scryptCallback(code, salt, SCRYPT_KEYLEN, SCRYPT_OPTIONS, (error, derived) => {
      if (error) rejectKey(error);
      else resolveKey(derived);
    });
  });
}

function unquoteEnvValue(rawValue) {
  const first = rawValue[0];
  if (first === '"' || first === "'") {
    const closeIdx = rawValue.indexOf(first, 1);
    return closeIdx >= 1 ? rawValue.slice(1, closeIdx) : rawValue.slice(1);
  }
  const commentIdx = rawValue.search(/\s+#/);
  const clean = commentIdx >= 0 ? rawValue.slice(0, commentIdx) : rawValue;
  return clean.trim();
}

function parseEnvFile(filePath) {
  const result = new Map();
  if (!existsSync(filePath)) return result;

  for (const rawLine of readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^(?:export\s+)?([A-Z0-9_]+)\s*[:=]\s*(.*)$/);
    if (!match) continue;
    const value = unquoteEnvValue(match[2].trim());
    if (value.length > 0) result.set(match[1], value);
  }
  return result;
}

function loadSecretConfig() {
  const envDb = process.env.DATABASE_URL?.trim();
  const envCode = process.env.ACCESS_CODE;
  if (envDb && envCode) {
    return { databaseUrl: envDb, accessCode: envCode };
  }

  const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  for (const relPath of [resolve('data', 'render-secrets.txt'), '.env.local']) {
    const parsed = parseEnvFile(resolve(rootDir, relPath));
    const databaseUrl = envDb || parsed.get('DATABASE_URL');
    const accessCode = envCode || parsed.get('ACCESS_CODE');
    if (databaseUrl && accessCode) {
      return { databaseUrl, accessCode };
    }
  }

  throw new Error('DATABASE_URL and ACCESS_CODE must both be set together in env, render-secrets.txt, or .env.local');
}

function resolveSslOption(databaseUrl) {
  const parsed = new URL(databaseUrl);
  const sslMode = parsed.searchParams.get('sslmode')?.toLowerCase();
  const host = parsed.hostname.replace(/^\[|\]$/g, '').toLowerCase();
  if (sslMode === 'disable' || host === 'localhost' || host === '127.0.0.1' || host === '::1') {
    return false;
  }
  return process.env.ALLOW_SELF_SIGNED_DB === '1'
    ? { rejectUnauthorized: false }
    : { rejectUnauthorized: true };
}

async function applyGateUpdate(pool, accessCode) {
  const client = await pool.connect();
  let txError;
  try {
    await client.query('BEGIN');
    await client.query(SCHEMA_SQL);
    const salt = randomBytes(SCRYPT_SALT_BYTES);
    const hash = await deriveKey(accessCode, salt);
    const res = await client.query(UPSERT_SQL, [salt.toString('hex'), hash.toString('hex')]);
    await client.query('COMMIT');
    return {
      version: res.rows[0].gate_version,
      updatedAt: new Date(res.rows[0].updated_at).toISOString(),
    };
  } catch (error) {
    txError = error;
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release(txError);
  }
}

async function verifyGateRoundTrip(pool, accessCode) {
  const check = await pool.query(
    "SELECT scrypt_salt, scrypt_hash FROM kalaiscope_access_gate WHERE id = 'primary' LIMIT 1",
  );
  const row = check.rows[0];
  if (!row) throw new Error('Self-test failed: primary row missing after commit');

  const storedSalt = Buffer.from(row.scrypt_salt, 'hex');
  const storedHash = Buffer.from(row.scrypt_hash, 'hex');
  const posMatch = timingSafeEqual(await deriveKey(accessCode, storedSalt), storedHash);
  const negMatch = timingSafeEqual(
    await deriveKey(`wrong_${randomBytes(8).toString('hex')}`, storedSalt),
    storedHash,
  );
  if (!posMatch || negMatch) {
    throw new Error(`Self-test failed: posMatch=${posMatch} negMatch=${negMatch}`);
  }
}

async function main() {
  const { databaseUrl, accessCode } = loadSecretConfig();
  const pool = new Pool({
    connectionString: databaseUrl,
    ssl: resolveSslOption(databaseUrl),
    connectionTimeoutMillis: 15000,
  });

  try {
    const { version, updatedAt } = await applyGateUpdate(pool, accessCode);
    await verifyGateRoundTrip(pool, accessCode);
    console.log(`GATE_UPDATED_OK version=${version} updated_at=${updatedAt} self_test=PASS`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error('GATE_UPDATE_FAILED:', error?.code ?? error?.name ?? 'UNKNOWN');
  process.exitCode = 1;
});
