export const ERROR_CODES = {
  INTERVIEW_NOT_FOUND: 'interview_not_found',
  CONSENT_REQUIRED: 'consent_required',
  SESSION_NOT_FOUND: 'session_not_found',
  SESSION_EXPIRED: 'session_expired',
  SESSION_CLOSED: 'session_closed',
  INVALID_PATH: 'invalid_path',
  POLARITY_REQUIRED: 'polarity_required',
  TOO_LARGE: 'too_large',
  BAD_MIME: 'bad_mime',
  AUDIO_NOT_FOUND: 'audio_not_found',
  AUDIO_UNACCESSIBLE: 'audio_unaccessible',
  SELFIE_REQUIRED: 'selfie_required',
  SELFIE_NOT_FOUND: 'selfie_not_found',
  IMAGE_UNREADABLE: 'image_unreadable',
  STORAGE_PROVIDER_UNCONFIGURED: 'storage_provider_unconfigured',
  STORAGE_UNAVAILABLE: 'storage_unavailable',
  STT_FAILED: 'stt_failed',
  STT_TIMEOUT: 'stt_timeout',
  STT_UNCONFIGURED: 'stt_unconfigured',
  INCOMPLETE_FLOW: 'incomplete_flow',
  FORBIDDEN: 'forbidden',
  UNAUTHORIZED: 'unauthorized',
  RATE_LIMITED: 'rate_limited',
  BAD_ORIGIN: 'bad_origin',
  VALIDATION_ERROR: 'validation_error',
  ARCHIVE_DELIVERY_FAILED: 'archive_delivery_failed',
  CONFLICT: 'conflict',
  INTERNAL_ERROR: 'internal_error',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

export interface AppError {
  code: ErrorCode;
  message: string;
  status: number;
  details?: unknown;
}

export function appError(
  code: ErrorCode,
  message: string,
  status: number,
  details?: unknown,
): AppError {
  return details === undefined ? { code, message, status } : { code, message, status, details };
}
