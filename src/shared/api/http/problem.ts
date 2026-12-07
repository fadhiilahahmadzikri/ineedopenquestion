import type { ErrorCode } from '@/shared/lib/errors';

export interface ProblemBody {
  error: {
    code: ErrorCode;
    message: string;
    details?: unknown;
  };
}

export class ApiHttpError extends Error {
  readonly code: ErrorCode;
  readonly status: number;
  readonly details?: unknown;

  constructor(code: ErrorCode, message: string, status: number, details?: unknown) {
    super(message);
    this.name = 'ApiHttpError';
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function isProblemBody(value: unknown): value is ProblemBody {
  if (!value || typeof value !== 'object') return false;
  const err = (value as Record<string, unknown>).error;
  if (!err || typeof err !== 'object') return false;
  return (
    typeof (err as Record<string, unknown>).code === 'string' &&
    typeof (err as Record<string, unknown>).message === 'string'
  );
}
