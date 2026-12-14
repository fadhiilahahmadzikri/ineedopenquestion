import { pgEnum } from 'drizzle-orm/pg-core';
import {
  EMAIL_OUTBOX_KINDS,
  EMAIL_OUTBOX_STATUSES,
  INTERVIEW_SHARE_STATUSES,
  INTERVIEW_VISIBILITIES,
  SESSION_STATUSES,
} from '../../config/sharing';

export const interviewStatusEnum = pgEnum('interview_status', ['draft', 'published', 'archived']);
export const interviewVisibilityEnum = pgEnum('interview_visibility', [...INTERVIEW_VISIBILITIES]);
export const interviewShareStatusEnum = pgEnum('interview_share_status', [
  ...INTERVIEW_SHARE_STATUSES,
]);
export const emailOutboxKindEnum = pgEnum('email_outbox_kind', [...EMAIL_OUTBOX_KINDS]);
export const emailOutboxStatusEnum = pgEnum('email_outbox_status', [...EMAIL_OUTBOX_STATUSES]);
export const sessionStatusEnum = pgEnum('session_status', [...SESSION_STATUSES]);
export const inputMethodEnum = pgEnum('input_method', ['voice', 'tap', 'skip', 'text']);
export const transcriptSourceEnum = pgEnum('transcript_source', [
  'web_speech',
  'server_stt',
  'none',
]);
export const transcriptStatusEnum = pgEnum('transcript_status', [
  'none',
  'pending',
  'done',
  'failed',
]);
export const branchPolarityEnum = pgEnum('branch_polarity', ['positive', 'negative']);
export const archivePlatformEnum = pgEnum('archive_platform', [
  'discord_webhook',
  'telegram_bot',
  'generic_webhook',
  'google_drive',
]);
export const archiveBatchStatusEnum = pgEnum('archive_batch_status', [
  'sending',
  'sent',
  'completed',
  'failed',
]);
export const storageProviderEnum = pgEnum('storage_provider', ['r2', 'supabase']);
export const workspaceStatusEnum = pgEnum('workspace_status', ['active', 'suspended']);
