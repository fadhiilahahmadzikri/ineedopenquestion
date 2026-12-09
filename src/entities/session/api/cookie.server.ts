import 'server-only';
import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { LIVE_STT_CONFIG, SESSION_TTL_SECONDS } from '@/shared/config';
import {
  buildSessionCookieValue,
  parseSessionCookieValue,
  verifySessionSecret,
} from '@/shared/lib/crypto';
import { getSessionCookieName } from '../lib/session-cookie-name';
import { findSessionWithInterviewById, type SessionWithInterview } from './session.repo.server';

const liveSessionCache = new Map<string, { session: SessionWithInterview; cachedAt: number }>();

export function invalidateLiveSessionCache(sessionId: string): void {
  liveSessionCache.delete(sessionId);
}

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

export async function readSessionCookieForId(
  expectedSessionId: string,
  options?: { allowShortCache?: boolean },
) {
  const now = Date.now();
  let session: SessionWithInterview | null = null;

  if (options?.allowShortCache) {
    const cached = liveSessionCache.get(expectedSessionId);
    if (
      cached &&
      now - cached.cachedAt <= LIVE_STT_CONFIG.SESSION_CACHE_TTL_MS &&
      cached.session.interviewVisibility === 'public' &&
      cached.session.status === 'in_progress'
    ) {
      session = cached.session;
    } else if (cached) {
      liveSessionCache.delete(expectedSessionId);
    }
  }

  if (!session) {
    session = await findSessionWithInterviewById(expectedSessionId);
    if (!session) {
      liveSessionCache.delete(expectedSessionId);
      return null;
    }
    if (
      options?.allowShortCache &&
      session.status === 'in_progress' &&
      session.interviewVisibility === 'public'
    ) {
      if (liveSessionCache.size >= LIVE_STT_CONFIG.SESSION_CACHE_MAX_ENTRIES) {
        const oldestKey = liveSessionCache.keys().next().value;
        if (oldestKey) liveSessionCache.delete(oldestKey);
      }
      liveSessionCache.set(expectedSessionId, { session, cachedAt: now });
    } else {
      liveSessionCache.delete(expectedSessionId);
    }
  }

  const cookieStore = await cookies();
  const raw = cookieStore.get(getSessionCookieName(session.interviewSlug))?.value;
  const parsed = parseSessionCookieValue(raw);
  if (!parsed || parsed.sessionId !== expectedSessionId) return null;

  if (!verifySessionSecret(parsed.secret, session.tokenHash)) {
    return null;
  }

  const expiryMs = SESSION_TTL_SECONDS * 1000;
  if (now - session.lastSeenAt.getTime() > expiryMs) {
    liveSessionCache.delete(expectedSessionId);
    return { ...session, expired: true as const };
  }

  return { ...session, expired: false as const };
}
