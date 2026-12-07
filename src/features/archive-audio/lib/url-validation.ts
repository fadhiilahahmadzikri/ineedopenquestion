import { ARCHIVE_EXTERNAL_HOSTS } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';

function parseIpv4Parts(ip: string): number[] | null {
  const match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(ip);
  if (!match) return null;
  const parts = [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
  return parts.every((n) => n >= 0 && n <= 255) ? parts : null;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase();
  if (ip.startsWith('::ffff:')) {
    return isPrivateOrReservedIp(ip.slice('::ffff:'.length));
  }

  const v4 = parseIpv4Parts(ip);
  if (v4) {
    const [first = 0, second = 0] = v4;
    if (first === 0 || first === 10 || first === 127 || first >= 224) return true;
    if (first === 100 && second >= 64 && second <= 127) return true;
    if (first === 169 && second === 254) return true;
    if (first === 172 && second >= 16 && second <= 31) return true;
    if (first === 192 && second === 168) return true;
    return false;
  }

  if (ip.includes(':')) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd')) return true;
    if (/^fe[89ab]/i.test(ip)) return true;
    return false;
  }

  return true;
}

export function isIpLiteralHost(hostname: string): boolean {
  const stripped = hostname.replace(/^\[|\]$/g, '');
  return parseIpv4Parts(stripped) !== null || stripped.includes(':');
}

export function parsePublicHttpsUrl(rawUrl: string): Result<URL, AppError> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Invalid URL.', 400));
  }

  if (parsed.protocol !== 'https:') {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Webhook URL must use HTTPS.', 400));
  }
  if (parsed.username || parsed.password) {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Webhook URL must not contain credentials.', 400),
    );
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Private hostnames are not allowed.', 400));
  }
  if (isIpLiteralHost(host) && isPrivateOrReservedIp(host.replace(/^\[|\]$/g, ''))) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Private IP targets are not allowed.', 400));
  }

  return ok(parsed);
}

const DISCORD_PATH_RE = /^\/api(?:\/v\d+)?\/webhooks\/(\d+)\/([A-Za-z0-9_-]+)$/;

export function parseDiscordWebhookUrl(rawUrl: string): Result<URL, AppError> {
  const parsedRes = parsePublicHttpsUrl(rawUrl);
  if (!parsedRes.ok) return parsedRes;

  const url = parsedRes.value;
  const host = url.hostname.toLowerCase();
  if (
    !ARCHIVE_EXTERNAL_HOSTS.DISCORD_HOSTS.includes(
      host as (typeof ARCHIVE_EXTERNAL_HOSTS.DISCORD_HOSTS)[number],
    )
  ) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        'Discord webhook URL must point to discord.com.',
        400,
      ),
    );
  }

  if (!DISCORD_PATH_RE.test(url.pathname)) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Invalid Discord webhook URL path.', 400));
  }

  return ok(url);
}

export function maskDiscordWebhookUrl(url: URL): string {
  const match = DISCORD_PATH_RE.exec(url.pathname);
  const hookId = match?.[1] ?? '';
  const idPreview = hookId.length > 6 ? `${hookId.slice(0, 4)}…${hookId.slice(-2)}` : '****';
  return `https://${url.hostname}/api/webhooks/${idPreview}/****`;
}

export function maskTelegramTarget(chatId: string, threadId?: number): string {
  const clean = chatId.trim();
  const maskedId = clean.length > 6 ? `${clean.slice(0, 4)}…${clean.slice(-3)}` : clean;
  return threadId ? `chat ${maskedId} (topic ${threadId})` : `chat ${maskedId}`;
}

export function maskGenericWebhookUrl(url: URL): string {
  return `https://${url.hostname}${url.pathname.slice(0, 24)}${url.pathname.length > 24 ? '…' : ''}`;
}
