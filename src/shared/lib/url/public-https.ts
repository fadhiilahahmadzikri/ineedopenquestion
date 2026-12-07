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
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'URL tidak valid.', 400));
  }

  if (parsed.protocol !== 'https:') {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'URL eksternal wajib memakai HTTPS.', 400));
  }
  if (parsed.username || parsed.password) {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, 'URL tidak boleh menyertakan kredensial.', 400),
    );
  }

  const host = parsed.hostname.toLowerCase();
  if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Host privat tidak diizinkan.', 400));
  }
  if (isIpLiteralHost(host) && isPrivateOrReservedIp(host.replace(/^\[|\]$/g, ''))) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Alamat IP privat tidak diizinkan.', 400));
  }

  return ok(parsed);
}
