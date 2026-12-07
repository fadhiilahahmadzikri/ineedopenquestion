import { SESSION_COOKIE_NAME } from '@/shared/config';

export function getSessionCookieName(slug: string): string {
  return `${SESSION_COOKIE_NAME}_${slug}`;
}
