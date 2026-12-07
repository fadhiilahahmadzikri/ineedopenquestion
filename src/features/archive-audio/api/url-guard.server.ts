import 'server-only';
import { lookup } from 'node:dns/promises';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import {
  isIpLiteralHost,
  isPrivateOrReservedIp,
  maskDiscordWebhookUrl,
  maskGenericWebhookUrl,
  maskTelegramTarget,
  parseDiscordWebhookUrl,
  parsePublicHttpsUrl,
} from '../lib/url-validation';

export {
  maskDiscordWebhookUrl,
  maskGenericWebhookUrl,
  maskTelegramTarget,
  parseDiscordWebhookUrl,
  parsePublicHttpsUrl,
};

export async function assertSafeExternalUrl(rawUrl: string): Promise<Result<URL, AppError>> {
  const parsedRes = parsePublicHttpsUrl(rawUrl);
  if (!parsedRes.ok) return parsedRes;

  const host = parsedRes.value.hostname.toLowerCase();
  if (isIpLiteralHost(host)) {
    return ok(parsedRes.value);
  }

  try {
    const records = await lookup(host, { all: true });
    if (records.length === 0 || records.some((r) => isPrivateOrReservedIp(r.address))) {
      return err(
        appError(ERROR_CODES.VALIDATION_ERROR, 'Webhook resolves to a private network IP.', 400),
      );
    }
  } catch {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Webhook hostname could not be resolved.', 400),
    );
  }

  return ok(parsedRes.value);
}
