import 'server-only';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SESSION_COOKIE_NAME, SESSION_TTL_SECONDS } from '@/shared/config';
import {
  buildSessionCookieValue,
  parseSessionCookieValue,
  verifySessionSecret,
} from '@/shared/lib/crypto';
import { findSessionWithVersionById } from './session.repo.server';

export function setSessionCookie(response: NextResponse, sessionId: string, secret: string): void {
  response.cookies.set(SESSION_COOKIE_NAME, buildSessionCookieValue(sessionId, secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function readSessionCookieForId(expectedSessionId?: string) {
  const cookieStore = await cookies();
  const raw = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  const parsed = parseSessionCookieValue(raw);
  if (!parsed) return null;
  if (expectedSessionId && parsed.sessionId !== expectedSessionId) return null;

  const session = await findSessionWithVersionById(parsed.sessionId);
  if (!session) return null;

  if (!verifySessionSecret(parsed.secret, session.tokenHash)) {
    return null;
  }

  const expiryMs = SESSION_TTL_SECONDS * 1000;
  if (Date.now() - session.lastSeenAt.getTime() > expiryMs) {
    return { ...session, expired: true as const };
  }

  return { ...session, expired: false as const };
}
