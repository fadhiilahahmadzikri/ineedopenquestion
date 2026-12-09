import 'server-only';
import { randomUUID } from 'node:crypto';

type LogLevel = 'info' | 'warn' | 'error';

const REDACTED_KEYS = new Set([
  'transcript',
  'text',
  'audiopath',
  'audio_path',
  'selfiepath',
  'selfie_path',
  'signedurl',
  'uploadurl',
  'accesskeyid',
  'secretaccesskey',
  'cookie',
  'token',
  'secret',
  'password',
  'authorization',
  'authorizationheader',
  'accesstoken',
  'refreshtoken',
  'name',
  'email',
  'emailaddress',
  'email_address',
  'recipient',
  'to',
  'cc',
  'bcc',
  'invitationurl',
  'invitation_url',
  'subject',
  'clerkinvitationid',
]);

function scrubValue(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => scrubValue(item));
  }
  if (value && typeof value === 'object') {
    return scrubMeta(value as Record<string, unknown>);
  }
  return value;
}

export function scrubMeta(meta: Record<string, unknown>): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (REDACTED_KEYS.has(key.toLowerCase())) {
      safe[key] = '[REDACTED]';
    } else {
      safe[key] = scrubValue(value);
    }
  }
  return safe;
}

function writeLog(level: LogLevel, message: string, meta: Record<string, unknown> = {}) {
  const entry = {
    ts: new Date().toISOString(),
    level,
    requestId: (meta.requestId as string | undefined) ?? randomUUID().slice(0, 8),
    message,
    ...scrubMeta(meta),
  };

  const serialized = JSON.stringify(entry);
  if (level === 'error') console.error(serialized);
  else if (level === 'warn') console.warn(serialized);
  else console.info(serialized);
}

export const serverLogger = {
  info: (message: string, meta?: Record<string, unknown>) => writeLog('info', message, meta),
  warn: (message: string, meta?: Record<string, unknown>) => writeLog('warn', message, meta),
  error: (message: string, meta?: Record<string, unknown>) => writeLog('error', message, meta),
};
