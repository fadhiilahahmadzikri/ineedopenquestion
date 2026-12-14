export const ARCHIVE_STAGE_KEYS = [
  'queued',
  'selecting_candidates',
  'downloading_media',
  'building_zip',
  'uploading_destinations',
  'recording_receipts',
  'cleaning_storage',
  'completed',
  'failed',
] as const;

export type ArchiveStageKey = (typeof ARCHIVE_STAGE_KEYS)[number];

export type ArchiveMilestoneStatus = 'pending' | 'in_progress' | 'done' | 'failed';

export interface ArchiveBatchMilestone {
  stage: ArchiveStageKey;
  status: ArchiveMilestoneStatus;
  startedAt: string;
  finishedAt?: string | null;
  detail?: string | null;
}

export const INPUT_METHOD_VALUES = ['voice', 'tap', 'skip', 'text'] as const;
export type CanonicalInputMethod = (typeof INPUT_METHOD_VALUES)[number];

export const OPEN_INPUT_MODE_VALUES = ['voice_only', 'text_only', 'per_question'] as const;
export type OpenInputMode = (typeof OPEN_INPUT_MODE_VALUES)[number];

export const TEXT_ANSWER_MAX_LENGTH = 5000;

export const BULK_SRT_CONFIG = {
  PACING_DELAY_MS: 1200,
  MAX_RATE_LIMIT_RETRIES_PER_ITEM: 3,
  DEFAULT_RETRY_WAIT_SEC: 15,
  MAX_RETRY_WAIT_SEC: 90,
  SMART_CHECK_CONCURRENCY: 5,
  SMART_CHECK_MAX_ITEMS: 150,
} as const;

export const SRT_FRESHNESS_STATUSES = [
  'missing_srt',
  'url_changed',
  'audio_modified',
  'unverified',
  'up_to_date',
  'probe_failed',
] as const;
export type SrtFreshnessStatus = (typeof SRT_FRESHNESS_STATUSES)[number];

export interface PromptAudioSrtMeta {
  etag?: string | null;
  lastModified?: string | null;
  contentLength?: number | null;
  checkedAt?: string;
}

export const RESPONDENT_COMPLETION_CONFIG = {
  TRANSCRIPT_WAIT_TIMEOUT_MS: 45_000,
} as const;

export const CAPTURE_STRATEGY_VALUES = ['concurrent', 'audio_only', 'tap_only', 'text_only'] as const;
export type AnswerCaptureStrategy = (typeof CAPTURE_STRATEGY_VALUES)[number];

export const STT_FAILURE_KINDS = [
  'rate_limit',
  'quota_exhausted',
  'auth_invalid',
  'item_error',
] as const;
export type SttFailureKind = (typeof STT_FAILURE_KINDS)[number];
