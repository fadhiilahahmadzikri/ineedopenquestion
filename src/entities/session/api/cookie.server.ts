import 'server-only';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { SESSION_TTL_SECONDS } from '@/shared/config';
import {
  buildSessionCookieValue,
  parseSessionCookieValue,
  verifySessionSecret,
} from '@/shared/lib/crypto';
import { getSessionCookieName } from '../lib/session-cookie-name';
import { findSessionWithInterviewById } from './session.repo.server';

export function setSessionCookie(
  response: NextResponse,
  slug: string,
  sessionId: string,
  secret: string,
): void {
  response.cookies.set(getSessionCookieName(slug), buildSessionCookieValue(sessionId, secret), {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function readSessionCookieForSlug(slug: string) {
  const cookieStore = await cookies();
  const raw = cookieStore.get(getSessionCookieName(slug))?.value;
  const parsed = parseSessionCookieValue(raw);
  if (!parsed) return null;

  const session = await findSessionWithInterviewById(parsed.sessionId);
  if (!session || session.interviewSlug !== slug) return null;

  if (!verifySessionSecret(parsed.secret, session.tokenHash)) {
    return null;
  }

  const expiryMs = SESSION_TTL_SECONDS * 1000;
  if (Date.now() - session.lastSeenAt.getTime() > expiryMs) {
    return { ...session, expired: true as const };
  }

  return { ...session, expired: false as const };
}

export async function readSessionCookieForId(expectedSessionId: string) {
  const session = await findSessionWithInterviewById(expectedSessionId);
  if (!session) return null;

  const cookieStore = await cookies();
  const raw = cookieStore.get(getSessionCookieName(session.interviewSlug))?.value;
  const parsed = parseSessionCookieValue(raw);
  if (!parsed || parsed.sessionId !== expectedSessionId) return null;

  if (!verifySessionSecret(parsed.secret, session.tokenHash)) {
    return null;
  }

  const expiryMs = SESSION_TTL_SECONDS * 1000;
  if (Date.now() - session.lastSeenAt.getTime() > expiryMs) {
    return { ...session, expired: true as const };
  }

  return { ...session, expired: false as const };
}
