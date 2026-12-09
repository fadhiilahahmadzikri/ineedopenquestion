import 'server-only';
import { randomUUID } from 'node:crypto';

type LogLevel = 'info' | 'warn' | 'error';

const REDACTED_KEYS = new Set([
  'transcript',
  'text',
  'audioPath',
  'audio_path',
  'selfiePath',
  'selfie_path',
  'signedUrl',
  'uploadUrl',
  'accessKeyId',
  'secretAccessKey',
  'cookie',
  'token',
  'secret',
  'password',
  'authorization',
  'name',
]);

function scrubMeta(meta: Record<string, unknown>): Record<string, unknown> {
  const safe: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    if (REDACTED_KEYS.has(key)) {
      safe[key] = '[REDACTED]';
    } else if (value && typeof value === 'object' && !Array.isArray(value)) {
      safe[key] = scrubMeta(value as Record<string, unknown>);
    } else {
      safe[key] = value;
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
