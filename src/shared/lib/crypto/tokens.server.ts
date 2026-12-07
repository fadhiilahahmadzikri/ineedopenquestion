import 'server-only';
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  hkdfSync,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto';
import { getServerEnv } from '@/shared/lib/env-server';

const ARCHIVE_CRYPTO_INFO = Buffer.from('open-question:archive-secrets:v1', 'utf8');
const ARCHIVE_CRYPTO_VERSION = 'v1';

function deriveArchiveKey(): Buffer {
  const { SESSION_TOKEN_PEPPER } = getServerEnv();
  const key = hkdfSync(
    'sha256',
    Buffer.from(SESSION_TOKEN_PEPPER, 'utf8'),
    Buffer.alloc(0),
    ARCHIVE_CRYPTO_INFO,
    32,
  );
  return Buffer.from(key);
}

export function encryptArchiveSecret(plaintext: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', deriveArchiveKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return [
    ARCHIVE_CRYPTO_VERSION,
    iv.toString('base64url'),
    tag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.');
}

export function decryptArchiveSecret(encoded: string): string {
  const parts = encoded.split('.');
  if (parts.length !== 4 || parts[0] !== ARCHIVE_CRYPTO_VERSION) {
    throw new Error('Unsupported encrypted archive secret format.');
  }
  const [, ivB64, tagB64, dataB64] = parts;
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error('Malformed encrypted archive secret.');
  }
  const decipher = createDecipheriv(
    'aes-256-gcm',
    deriveArchiveKey(),
    Buffer.from(ivB64, 'base64url'),
  );
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64url')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function generateSessionSecret(): string {
  return randomBytes(32).toString('base64url');
}

export function hashSessionSecret(secret: string): string {
  const { SESSION_TOKEN_PEPPER } = getServerEnv();
  return createHmac('sha256', SESSION_TOKEN_PEPPER).update(secret).digest('hex');
}

export function buildSessionCookieValue(sessionId: string, secret: string): string {
  return `${sessionId}.${secret}`;
}

export function parseSessionCookieValue(
  raw: string | undefined,
): { sessionId: string; secret: string } | null {
  if (!raw) return null;
  const dotIdx = raw.indexOf('.');
  if (dotIdx <= 0 || dotIdx === raw.length - 1) return null;
  const sessionId = raw.slice(0, dotIdx);
  const secret = raw.slice(dotIdx + 1);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(sessionId)) {
    return null;
  }
  return { sessionId, secret };
}

export function verifySessionSecret(secret: string, expectedHash: string): boolean {
  const computed = hashSessionSecret(secret);
  const a = Buffer.from(computed, 'hex');
  const b = Buffer.from(expectedHash, 'hex');
  if (a.length === 0 || a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Derives an irreversible opaque key for Realtime WebSocket presence so raw session UUIDs
 * are never exposed on public WebSocket presence topics.
 */
export function computeSessionPresenceKey(sessionId: string): string {
  const { SESSION_TOKEN_PEPPER } = getServerEnv();
  return createHmac('sha256', SESSION_TOKEN_PEPPER)
    .update(`presence:${sessionId}`)
    .digest('hex')
    .slice(0, 24);
}
