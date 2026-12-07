import { ARCHIVE_EXTERNAL_HOSTS } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { isPrivateOrReservedIp, parsePublicHttpsUrl } from '@/shared/lib/url';

export { isPrivateOrReservedIp, parsePublicHttpsUrl };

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

export function maskGoogleDriveTarget(folderName: string, accountEmail?: string): string {
  const cleanFolder = folderName.trim() || 'open-question-backup';
  return accountEmail ? `Drive: ${cleanFolder} (${accountEmail})` : `Drive: ${cleanFolder}`;
}
