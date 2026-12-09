import { PAGE_ROUTES } from '@/shared/config';

const REDIRECT_PARSE_BASE = 'https://redirect.local';

/**
 * Restricts post-auth redirects strictly to same-origin relative paths (`/...` and never `//...` or auth loops).
 */
export function sanitizeSafeRelativeRedirect(
  rawUrl: string | string[] | null | undefined,
  fallbackPath: string = PAGE_ROUTES.SHARED,
): string {
  const candidate = (Array.isArray(rawUrl) ? rawUrl[0] : rawUrl)?.trim() ?? '';
  if (!candidate) return fallbackPath;
  if (!candidate.startsWith('/') || candidate.startsWith('//') || candidate.includes('\\')) {
    return fallbackPath;
  }
  if (/[\r\n\0]/.test(candidate)) {
    return fallbackPath;
  }

  try {
    const parsed = new URL(candidate, REDIRECT_PARSE_BASE);
    if (parsed.origin !== REDIRECT_PARSE_BASE) {
      return fallbackPath;
    }
    if (
      parsed.pathname === PAGE_ROUTES.SIGN_IN ||
      parsed.pathname.startsWith(`${PAGE_ROUTES.SIGN_IN}/`) ||
      parsed.pathname === PAGE_ROUTES.SIGN_UP ||
      parsed.pathname.startsWith(`${PAGE_ROUTES.SIGN_UP}/`)
    ) {
      return fallbackPath;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallbackPath;
  }
}
