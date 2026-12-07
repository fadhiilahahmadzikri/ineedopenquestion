import 'server-only';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { getServerEnv } from '@/shared/lib/env-server';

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
