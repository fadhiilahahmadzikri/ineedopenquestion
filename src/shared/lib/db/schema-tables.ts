import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  real,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  ARCHIVE_STAGE_KEYS,
  type ArchiveBatchMilestone,
} from '@/shared/config';
import {
  archiveBatchStatusEnum,
  archivePlatformEnum,
  branchPolarityEnum,
  inputMethodEnum,
  interviewShareStatusEnum,
  interviewStatusEnum,
  interviewVisibilityEnum,
  sessionStatusEnum,
  storageProviderEnum,
  transcriptSourceEnum,
  transcriptStatusEnum,
} from './schema-enums';

export const workspaces = pgTable(
  'workspaces',
  {
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    slug: text('slug'),
    ownerClerkUserId: text('owner_clerk_user_id').notNull(),
    isLegacyClaimable: boolean('is_legacy_claimable').notNull().default(false),
    status: text('status').$type<'active' | 'suspended'>().notNull().default('active'),
    suspendedAt: timestamp('suspended_at', { withTimezone: true }),
    suspendedReason: text('suspended_reason'),
    suspendedByClerkUserId: text('suspended_by_clerk_user_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('workspaces_status_created_idx').on(table.status, table.createdAt),
    check(
      'workspaces_name_nonempty_chk',
      sql`char_length(trim(${table.name})) between 1 and 120`,
    ),
    check('workspaces_status_chk', sql`${table.status} in ('active', 'suspended')`),
  ],
);

export const interviews = pgTable(
  'interviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: text('tenant_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    status: interviewStatusEnum('status').notNull().default('draft'),
    visibility: interviewVisibilityEnum('visibility').notNull().default('public'),
    definition: jsonb('definition').$type<Record<string, unknown>>().notNull(),
    createdByClerkUserId: text('created_by_clerk_user_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('interviews_tenant_updated_idx').on(table.tenantId, table.updatedAt),
    index('interviews_status_visibility_updated_idx').on(
      table.status,
      table.visibility,
      table.updatedAt,
    ),
    index('interviews_archived_tenant_idx')
      .on(table.tenantId)
      .where(sql`${table.status} = 'archived'`),
    check('interviews_slug_format_chk', sql`${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$'`),
  ],
);

export const interviewShares = pgTable(
  'interview_shares',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: text('tenant_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    interviewId: uuid('interview_id')
      .notNull()
      .references(() => interviews.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    status: interviewShareStatusEnum('status').notNull().default('invited'),
    clerkInvitationId: text('clerk_invitation_id'),
    invitedByClerkUserId: text('invited_by_clerk_user_id'),
    invitedAt: timestamp('invited_at', { withTimezone: true }),
    acceptedByClerkUserId: text('accepted_by_clerk_user_id'),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }),
    revokedByClerkUserId: text('revoked_by_clerk_user_id'),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    lastNotifiedAt: timestamp('last_notified_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('interview_shares_unique_email').on(table.interviewId, table.email),
    index('interview_shares_email_status_idx').on(table.email, table.status),
    index('interview_shares_tenant_created_idx').on(table.tenantId, table.createdAt),
    check(
      'interview_shares_email_norm_chk',
      sql`${table.email} = lower(btrim(${table.email})) and char_length(${table.email}) between 3 and 254 and ${table.email} ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'`,
    ),
  ],
);

export const interviewSessions = pgTable(
  'interview_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    interviewId: uuid('interview_id')
      .notNull()
      .references(() => interviews.id, { onDelete: 'cascade' }),
    status: sessionStatusEnum('status').notNull().default('in_progress'),
    tokenHash: text('token_hash').notNull(),
    locale: text('locale').notNull(),
    consentTextVersion: text('consent_text_version').notNull(),
    consentedAt: timestamp('consented_at', { withTimezone: true }).notNull(),
    userAgent: text('user_agent'),
    capability: jsonb('capability').$type<Record<string, unknown>>().notNull().default({}),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    respondentClerkUserId: text('respondent_clerk_user_id'),
    interviewShareId: uuid('interview_share_id').references(() => interviewShares.id, {
      onDelete: 'set null',
    }),
    blockedAt: timestamp('blocked_at', { withTimezone: true }),
    selfieStorageProvider: storageProviderEnum('selfie_storage_provider'),
    selfiePath: text('selfie_path'),
    selfieMime: text('selfie_mime'),
    selfieSizeBytes: bigint('selfie_size_bytes', { mode: 'number' }),
    selfieWidth: integer('selfie_width'),
    selfieHeight: integer('selfie_height'),
    selfieCapturedAt: timestamp('selfie_captured_at', { withTimezone: true }),
  },
  (table) => [
    index('interview_sessions_interview_status_idx').on(
      table.interviewId,
      table.status,
      table.startedAt,
    ),
    index('interview_sessions_share_status_idx')
      .on(table.interviewShareId, table.status)
      .where(sql`${table.interviewShareId} is not null`),
    index('interview_sessions_respondent_clerk_idx')
      .on(table.respondentClerkUserId)
      .where(sql`${table.respondentClerkUserId} is not null`),
    check(
      'interview_sessions_selfie_provider_pair_chk',
      sql`(${table.selfiePath} is null) = (${table.selfieStorageProvider} is null)`,
    ),
    check(
      'interview_sessions_selfie_size_chk',
      sql`${table.selfieSizeBytes} is null or ${table.selfieSizeBytes} > 0`,
    ),
    check(
      'interview_sessions_selfie_dims_chk',
      sql`(${table.selfieWidth} is null or ${table.selfieWidth} > 0) and (${table.selfieHeight} is null or ${table.selfieHeight} > 0)`,
    ),
  ],
);

export const archiveDestinations = pgTable(
  'archive_destinations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: text('tenant_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    platform: archivePlatformEnum('platform').notNull(),
    encryptedConfig: text('encrypted_config').notNull(),
    maskedTarget: text('masked_target').notNull(),
    isEnabled: boolean('is_enabled').notNull().default(true),
    createdBy: uuid('created_by'),
    createdByClerkUserId: text('created_by_clerk_user_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('archive_destinations_tenant_created_idx').on(table.tenantId, table.createdAt),
  ],
);

export const archiveBatches = pgTable(
  'archive_batches',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: text('tenant_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    interviewId: uuid('interview_id').references(() => interviews.id, { onDelete: 'set null' }),
    destinationIds: uuid('destination_ids').array().notNull(),
    status: archiveBatchStatusEnum('status').notNull().default('sending'),
    fileCount: integer('file_count').notNull().default(0),
    totalAudioBytes: bigint('total_audio_bytes', { mode: 'number' }).notNull().default(0),
    zipPartCount: integer('zip_part_count').notNull().default(0),
    deletedFromStorage: boolean('deleted_from_storage').notNull().default(false),
    errorMessage: text('error_message'),
    currentStage: text('current_stage').$type<(typeof ARCHIVE_STAGE_KEYS)[number] | null>(),
    milestones: jsonb('milestones').$type<ArchiveBatchMilestone[]>().notNull().default([]),
    createdBy: uuid('created_by'),
    createdByClerkUserId: text('created_by_clerk_user_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => [
    index('archive_batches_tenant_created_idx').on(table.tenantId, table.createdAt),
    check('archive_batches_file_count_nonneg_chk', sql`${table.fileCount} >= 0`),
    check('archive_batches_bytes_nonneg_chk', sql`${table.totalAudioBytes} >= 0`),
    check('archive_batches_parts_nonneg_chk', sql`${table.zipPartCount} >= 0`),
  ],
);

export const answers = pgTable(
  'answers',
  {
    id: uuid('id').primaryKey(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => interviewSessions.id, { onDelete: 'cascade' }),
    questionId: text('question_id').notNull(),
    inputMethod: inputMethodEnum('input_method').notNull(),
    polarity: branchPolarityEnum('polarity'),
    transcript: text('transcript'),
    transcriptSource: transcriptSourceEnum('transcript_source').notNull().default('none'),
    transcriptStatus: transcriptStatusEnum('transcript_status').notNull().default('none'),
    transcriptError: text('transcript_error'),
    transcriptUpdatedAt: timestamp('transcript_updated_at', { withTimezone: true }),
    transcriptConfidence: real('transcript_confidence'),
    audioPath: text('audio_path'),
    audioStorageProvider: storageProviderEnum('audio_storage_provider'),
    audioMime: text('audio_mime'),
    audioDurationMs: integer('audio_duration_ms'),
    audioSizeBytes: bigint('audio_size_bytes', { mode: 'number' }),
    captureStrategy: text('capture_strategy'),
    degradedReason: text('degraded_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    supersededAt: timestamp('superseded_at', { withTimezone: true }),
    supersededReason: text('superseded_reason'),
    audioArchivedAt: timestamp('audio_archived_at', { withTimezone: true }),
    audioArchiveBatchId: uuid('audio_archive_batch_id').references(() => archiveBatches.id, {
      onDelete: 'set null',
    }),
  },
  (table) => [
    uniqueIndex('answers_one_active_per_question')
      .on(table.sessionId, table.questionId)
      .where(sql`${table.supersededAt} is null`),
    index('answers_session_idx').on(table.sessionId, table.createdAt),
    check(
      'answers_confidence_range_chk',
      sql`${table.transcriptConfidence} between 0 and 1`,
    ),
    check('answers_duration_nonneg_chk', sql`${table.audioDurationMs} >= 0`),
    check('answers_size_nonneg_chk', sql`${table.audioSizeBytes} >= 0`),
    check(
      'answers_superseded_reason_chk',
      sql`${table.supersededReason} in ('replaced', 'branch_changed')`,
    ),
    check(
      'answers_superseded_pair_chk',
      sql`(${table.supersededAt} is null) = (${table.supersededReason} is null)`,
    ),
    check(
      'answers_transcript_error_only_when_failed_chk',
      sql`${table.transcriptStatus} = 'failed' or ${table.transcriptError} is null`,
    ),
    check(
      'answers_audio_provider_pair_chk',
      sql`${table.audioPath} is null or ${table.audioStorageProvider} is not null`,
    ),
  ],
);

export const sessionEvents = pgTable(
  'session_events',
  {
    id: bigint('id', { mode: 'number' }).generatedAlwaysAsIdentity().primaryKey(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => interviewSessions.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('session_events_session_idx').on(table.sessionId, table.occurredAt)],
);

export const appAdmins = pgTable('app_admins', {
  userId: uuid('user_id').primaryKey(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const keepalive = pgTable(
  'keepalive',
  {
    id: smallint('id').primaryKey().default(1),
    lastPingAt: timestamp('last_ping_at', { withTimezone: true }).notNull().defaultNow(),
    pingCount: bigint('ping_count', { mode: 'number' }).notNull().default(0),
  },
  (table) => [check('keepalive_id_singleton_chk', sql`${table.id} = 1`)],
);

export const storageSettings = pgTable(
  'storage_settings',
  {
    id: smallint('id').primaryKey().default(1),
    activeProvider: storageProviderEnum('active_provider').notNull().default('r2'),
    updatedBy: uuid('updated_by'),
    updatedByClerkUserId: text('updated_by_clerk_user_id'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check('storage_settings_id_singleton_chk', sql`${table.id} = 1`)],
);

export const socialLinks = pgTable(
  'social_links',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: text('tenant_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    subtitle: text('subtitle'),
    url: text('url').notNull(),
    platformKey: text('platform_key').notNull().default('website'),
    sortOrder: integer('sort_order').notNull().default(0),
    isEnabled: boolean('is_enabled').notNull().default(true),
    createdBy: uuid('created_by'),
    createdByClerkUserId: text('created_by_clerk_user_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('social_links_sort_idx').on(table.sortOrder, table.createdAt),
    index('social_links_tenant_sort_idx').on(table.tenantId, table.sortOrder, table.createdAt),
    check('social_links_url_http_chk', sql`${table.url} ~* '^https?://'`),
    check(
      'social_links_title_nonempty_chk',
      sql`char_length(trim(${table.title})) between 1 and 80`,
    ),
    check('social_links_sort_order_nonneg_chk', sql`${table.sortOrder} >= 0`),
  ],
);

export const dbBackupRuns = pgTable(
  'db_backup_runs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    runId: text('run_id').notNull().unique(),
    status: text('status').notNull(),
    stage: text('stage').notNull(),
    errorMessage: text('error_message'),
    warnings: text('warnings'),
    fileName: text('file_name'),
    sha256: text('sha256'),
    dbSizeBytes: bigint('db_size_bytes', { mode: 'number' }),
    dumpBytes: bigint('dump_bytes', { mode: 'number' }),
    encryptedBytes: bigint('encrypted_bytes', { mode: 'number' }),
    driveBackupBytes: bigint('drive_backup_bytes', { mode: 'number' }),
    driveFreeBytes: bigint('drive_free_bytes', { mode: 'number' }),
    drillPassed: boolean('drill_passed'),
    runUrl: text('run_url'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }).notNull(),
    durationSeconds: integer('duration_seconds').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('db_backup_runs_finished_idx').on(table.finishedAt),
    check('db_backup_runs_status_chk', sql`${table.status} in ('success', 'failed')`),
  ],
);

export const interviewArchiveDestinations = pgTable(
  'interview_archive_destinations',
  {
    interviewId: uuid('interview_id')
      .notNull()
      .references(() => interviews.id, { onDelete: 'cascade' }),
    destinationId: uuid('destination_id')
      .notNull()
      .references(() => archiveDestinations.id, { onDelete: 'cascade' }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.interviewId, table.destinationId] }),
    index('interview_archive_dest_dest_idx').on(table.destinationId),
  ],
);

export const answerDestinationBackups = pgTable(
  'answer_destination_backups',
  {
    answerId: uuid('answer_id')
      .notNull()
      .references(() => answers.id, { onDelete: 'cascade' }),
    destinationId: uuid('destination_id')
      .notNull()
      .references(() => archiveDestinations.id, { onDelete: 'cascade' }),
    batchId: uuid('batch_id').references(() => archiveBatches.id, { onDelete: 'set null' }),
    backedUpAt: timestamp('backed_up_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.answerId, table.destinationId] }),
    index('answer_destination_backups_dest_idx').on(table.destinationId, table.answerId),
  ],
);

export const groqUsageLedger = pgTable(
  'groq_usage_ledger',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    chunkIndex: integer('chunk_index').notNull().default(0),
    model: text('model').notNull(),
    statusCode: integer('status_code').notNull(),
    audioDurationMs: integer('audio_duration_ms').notNull().default(0),
    billedSeconds: integer('billed_seconds').notNull(),
    latencyMs: integer('latency_ms').notNull().default(0),
    retryAfterSec: integer('retry_after_sec'),
    errorCode: text('error_code'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('groq_usage_ledger_created_idx').on(table.createdAt),
    check('groq_usage_ledger_billed_nonneg_chk', sql`${table.billedSeconds} >= 0`),
  ],
);

export const groqBudgetState = pgTable(
  'groq_budget_state',
  {
    id: smallint('id').primaryKey().default(1),
    pausedUntil: timestamp('paused_until', { withTimezone: true }),
    last429At: timestamp('last_429_at', { withTimezone: true }),
    lastReason: text('last_reason'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check('groq_budget_state_id_singleton_chk', sql`${table.id} = 1`)],
);

export const groqTranscriptionCache = pgTable(
  'groq_transcription_cache',
  {
    cacheKey: text('cache_key').primaryKey(),
    audioSha256: text('audio_sha256').notNull(),
    model: text('model').notNull(),
    language: text('language').notNull(),
    paramsHash: text('params_hash').notNull(),
    durationMs: integer('duration_ms').notNull(),
    manifestJson: jsonb('manifest_json').$type<Record<string, unknown>>().notNull().default({}),
    rawChunksJson: jsonb('raw_chunks_json').$type<unknown[]>().notNull().default([]),
    irJson: jsonb('ir_json').$type<Record<string, unknown>>().notNull().default({}),
    promptHint: text('prompt_hint'),
    hitCount: integer('hit_count').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    lastAccessedAt: timestamp('last_accessed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index('groq_transcription_cache_sha_idx').on(table.audioSha256)],
);

export const studioAppearanceSettings = pgTable(
  'studio_appearance_settings',
  {
    id: smallint('id').primaryKey().default(1),
    mascotConfig: jsonb('mascot_config').$type<Record<string, unknown>>().notNull().default({}),
    ditherConfig: jsonb('dither_config').$type<Record<string, unknown>>().notNull().default({}),
    qrConfig: jsonb('qr_config').$type<Record<string, unknown>>().notNull().default({}),
    updatedByClerkUserId: text('updated_by_clerk_user_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check('studio_appearance_settings_id_singleton_chk', sql`${table.id} = 1`)],
);
