import { sql } from 'drizzle-orm';
import {
  bigint,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { INTERVIEW_SHARE_AUDIT_ACTIONS, type InterviewShareAuditAction } from '../../config/sharing';
import { emailOutboxKindEnum, emailOutboxStatusEnum } from './schema-enums';
import { interviewShares, interviews, workspaces } from './schema-tables';

const AUDIT_ACTION_SQL_LIST = sql.raw(
  INTERVIEW_SHARE_AUDIT_ACTIONS.map((a) => `'${a}'`).join(', '),
);

export const emailOutbox = pgTable(
  'email_outbox',
  {
    id: bigint('id', { mode: 'number' }).generatedAlwaysAsIdentity().primaryKey(),
    tenantId: text('tenant_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    interviewShareId: uuid('interview_share_id')
      .notNull()
      .references(() => interviewShares.id, { onDelete: 'cascade' }),
    kind: emailOutboxKindEnum('kind').notNull(),
    status: emailOutboxStatusEnum('status').notNull().default('pending'),
    dispatchRound: integer('dispatch_round').notNull().default(1),
    attempts: integer('attempts').notNull().default(0),
    nextAttemptAt: timestamp('next_attempt_at', { withTimezone: true }).notNull().defaultNow(),
    providerMsgId: text('provider_msg_id'),
    errorCode: text('error_code'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    sentAt: timestamp('sent_at', { withTimezone: true }),
  },
  (table) => [
    unique('email_outbox_share_kind_round_uniq').on(
      table.interviewShareId,
      table.kind,
      table.dispatchRound,
    ),
    index('email_outbox_due_idx')
      .on(table.status, table.nextAttemptAt)
      .where(sql`${table.status} in ('pending', 'failed')`),
    index('email_outbox_sent_at_idx')
      .on(table.sentAt)
      .where(sql`${table.status} = 'sent'`),
    index('email_outbox_tenant_created_idx').on(table.tenantId, table.createdAt),
    check('email_outbox_dispatch_round_pos_chk', sql`${table.dispatchRound} >= 1`),
    check('email_outbox_attempts_nonneg_chk', sql`${table.attempts} >= 0`),
  ],
);

export const interviewShareAuditLogs = pgTable(
  'interview_share_audit_logs',
  {
    id: bigint('id', { mode: 'number' }).generatedAlwaysAsIdentity().primaryKey(),
    tenantId: text('tenant_id')
      .notNull()
      .references(() => workspaces.id, { onDelete: 'cascade' }),
    interviewId: uuid('interview_id')
      .notNull()
      .references(() => interviews.id, { onDelete: 'cascade' }),
    actorClerkUserId: text('actor_clerk_user_id').notNull(),
    action: text('action').$type<InterviewShareAuditAction>().notNull(),
    emailHmac: text('email_hmac'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('interview_share_audit_interview_idx').on(table.interviewId, table.createdAt),
    index('interview_share_audit_tenant_idx').on(table.tenantId, table.createdAt),
    check('interview_share_audit_action_chk', sql`${table.action} in (${AUDIT_ACTION_SQL_LIST})`),
  ],
);
