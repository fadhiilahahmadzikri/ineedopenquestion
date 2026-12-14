import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { workspaces } from './schema-tables';

export const sttConnectors = pgTable(
  'stt_connectors',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: text('tenant_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    provider: text('provider').$type<'groq'>().notNull().default('groq'),
    name: text('name').notNull(),
    encryptedApiKey: text('encrypted_api_key').notNull(),
    maskedKey: text('masked_key').notNull(),
    isEnabled: boolean('is_enabled').notNull().default(true),
    priority: integer('priority').notNull().default(0),
    cooldownUntil: timestamp('cooldown_until', { withTimezone: true }),
    quotaExhaustedUntil: timestamp('quota_exhausted_until', { withTimezone: true }),
    invalidKeyReason: text('invalid_key_reason'),
    lastErrorMessage: text('last_error_message'),
    lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
    usageCount: integer('usage_count').notNull().default(0),
    createdByClerkUserId: text('created_by_clerk_user_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('stt_connectors_tenant_order_idx').on(table.tenantId, table.priority, table.createdAt),
    check('stt_connectors_provider_chk', sql`${table.provider} in ('groq')`),
    check(
      'stt_connectors_name_nonempty_chk',
      sql`char_length(trim(${table.name})) between 1 and 80`,
    ),
    check('stt_connectors_priority_nonneg_chk', sql`${table.priority} >= 0`),
    check('stt_connectors_usage_nonneg_chk', sql`${table.usageCount} >= 0`),
  ],
);

export const tenantSttSettings = pgTable(
  'tenant_stt_settings',
  {
    tenantId: text('tenant_id')
      .primaryKey()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    roundRobinEnabled: boolean('round_robin_enabled').notNull().default(false),
    rrCursor: integer('rr_cursor').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [check('tenant_stt_settings_cursor_nonneg_chk', sql`${table.rrCursor} >= 0`)],
);

export const groqUsageLedger = pgTable(
  'groq_usage_ledger',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: text('tenant_id').references(() => workspaces.id, { onDelete: 'cascade' }),
    connectorId: uuid('connector_id').references(() => sttConnectors.id, { onDelete: 'set null' }),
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
    index('groq_usage_ledger_tenant_created_idx').on(table.tenantId, table.createdAt),
    index('groq_usage_ledger_connector_created_idx').on(table.connectorId, table.createdAt),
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
