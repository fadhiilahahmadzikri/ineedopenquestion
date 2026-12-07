import 'server-only';
import { lookup } from 'node:dns/promises';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { isIpLiteralHost, isPrivateOrReservedIp, parsePublicHttpsUrl } from './public-https';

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
        appError(ERROR_CODES.VALIDATION_ERROR, 'Host mengarah ke jaringan privat.', 400),
      );
    }
  } catch {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Hostname eksternal gagal diselesaikan.', 400),
    );
  }

  return ok(parsedRes.value);
}
