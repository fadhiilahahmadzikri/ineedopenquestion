import 'server-only';
import { after } from 'next/server';
import { and, eq, gte, sql } from 'drizzle-orm';
import { listActiveSocialLinks } from '@/entities/social-link/server';
import {
  OUTBOX_BACKOFF_MINUTES,
  PAGE_ROUTES,
  SHARE_LIMITS,
  type EmailOutboxKind,
} from '@/shared/config';
import {
  emailOutbox,
  getDb,
  interviewShares,
} from '@/shared/lib/db';
import { getServerEnv } from '@/shared/lib/env-server';
import { serverLogger } from '@/shared/lib/logger';
import { resolvePathBInvitationLink } from './clerk-share.server';
import {
  createShareNotifierFromEnv,
  getShareExpiresDays,
  type ShareNotifier,
} from './share-notifier.server';

interface ClaimedOutboxRow {
  id: number;
  tenantId: string;
  interviewShareId: string;
  dispatchRound: number;
  attempts: number;
  email: string;
  shareStatus: 'invited' | 'accepted' | 'revoked';
  expiresAt: Date | null;
  clerkInvitationId: string | null;
  interviewSlug: string;
  interviewTitle: string;
  interviewStatus: 'draft' | 'published' | 'archived';
  interviewVisibility: 'public' | 'private';
  organizerName: string;
}

export interface ProcessOutboxOptions {
  interviewId?: string;
  shareIds?: string[];
  limit?: number;
  notifier?: ShareNotifier;
  sleepFn?: (ms: number) => Promise<void>;
}

export interface ProcessOutboxSummary {
  claimed: number;
  sent: number;
  failed: number;
  skipped: number;
  deferredQuota: number;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

function startOfUtcDay(date: Date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function nextUtcDayStart(date: Date = new Date()): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + 1));
}

export async function countRemainingDailyResendQuota(): Promise<number> {
  const db = getDb();
  const utcToday = startOfUtcDay();
  const [row] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(emailOutbox)
    .where(and(eq(emailOutbox.status, 'sent'), gte(emailOutbox.sentAt, utcToday)));

  const sentToday = row?.count ?? 0;
  return Math.max(0, SHARE_LIMITS.MAX_RESEND_DAILY_QUOTA - sentToday);
}

async function claimDueOutboxRows(options: ProcessOutboxOptions): Promise<ClaimedOutboxRow[]> {
  const db = getDb();
  const limit = Math.max(1, Math.min(options.limit ?? SHARE_LIMITS.OUTBOX_BATCH_SIZE, 25));

  return db.transaction(async (tx) => {
    const interviewClause = options.interviewId
      ? sql`and s.interview_id = ${options.interviewId}`
      : sql``;
    const shareIdsClause =
      options.shareIds && options.shareIds.length > 0
        ? sql`and o.interview_share_id = any(${options.shareIds}::uuid[])`
        : sql``;

    const result = await tx.execute(sql`
      with due as (
        select o.id
        from public.email_outbox o
        inner join public.interview_shares s on s.id = o.interview_share_id
        where o.status in ('pending', 'failed')
          and o.next_attempt_at <= now()
          and o.attempts < ${SHARE_LIMITS.OUTBOX_MAX_ATTEMPTS}
          ${interviewClause}
          ${shareIdsClause}
        order by o.next_attempt_at asc, o.id asc
        limit ${limit}
        for update of o skip locked
      )
      update public.email_outbox o
      set
        status = 'sending',
        updated_at = now()
      from due, public.interview_shares s, public.interviews i, public.workspaces w
      where o.id = due.id
        and s.id = o.interview_share_id
        and i.id = s.interview_id
        and w.id = i.tenant_id
      returning
        o.id,
        o.tenant_id as "tenantId",
        o.interview_share_id as "interviewShareId",
        o.dispatch_round as "dispatchRound",
        o.attempts,
        s.email,
        s.status as "shareStatus",
        s.expires_at as "expiresAt",
        s.clerk_invitation_id as "clerkInvitationId",
        i.slug as "interviewSlug",
        i.title as "interviewTitle",
        i.status as "interviewStatus",
        i.visibility as "interviewVisibility",
        w.name as "organizerName"
    `);

    return (Array.isArray(result) ? result : []) as unknown as ClaimedOutboxRow[];
  });
}

function isShareEligibleForDelivery(row: ClaimedOutboxRow, now: Date = new Date()): boolean {
  if (row.shareStatus === 'revoked') return false;
  if (row.expiresAt && new Date(row.expiresAt).getTime() <= now.getTime()) return false;
  if (row.interviewStatus !== 'published' || row.interviewVisibility !== 'private') return false;
  return true;
}

export async function processPendingOutboxUseCase(
  options: ProcessOutboxOptions = {},
): Promise<ProcessOutboxSummary> {
  const claimed = await claimDueOutboxRows(options);
  if (claimed.length === 0) {
    return { claimed: 0, sent: 0, failed: 0, skipped: 0, deferredQuota: 0 };
  }

  const db = getDb();
  const { APP_ORIGIN } = getServerEnv();
  const normalizedOrigin = APP_ORIGIN.replace(/\/$/, '');
  const sharedHubUrl = `${normalizedOrigin}${PAGE_ROUTES.SHARED}`;
  const notifier = options.notifier ?? createShareNotifierFromEnv();
  const sleep = options.sleepFn ?? defaultSleep;
  const expiresInDays = getShareExpiresDays();

  let remainingDailyQuota = await countRemainingDailyResendQuota();
  const batchTimestamp = new Date();
  const distinctEligibleTenantIds =
    remainingDailyQuota > 0
      ? [
          ...new Set(
            claimed
              .filter((row) => isShareEligibleForDelivery(row, batchTimestamp))
              .map((row) => row.tenantId),
          ),
        ]
      : [];
  const socialLinkEntries =
    distinctEligibleTenantIds.length > 0
      ? await Promise.all(
          distinctEligibleTenantIds.map(
            async (tenantId) => [tenantId, await listActiveSocialLinks(tenantId)] as const,
          ),
        )
      : [];
  const socialLinksByTenant = new Map(socialLinkEntries);

  let sent = 0;
  let failed = 0;
  let skipped = 0;
  let deferredQuota = 0;

  for (let i = 0; i < claimed.length; i += 1) {
    const row = claimed[i]!;
    const now = new Date();

    if (!isShareEligibleForDelivery(row, now)) {
      await db
        .update(emailOutbox)
        .set({
          status: 'skipped',
          errorCode: 'share_inactive',
          updatedAt: now,
        })
        .where(eq(emailOutbox.id, row.id));
      skipped += 1;
      continue;
    }

    if (remainingDailyQuota <= 0) {
      await db
        .update(emailOutbox)
        .set({
          status: 'failed',
          errorCode: 'daily_quota_reached',
          nextAttemptAt: nextUtcDayStart(now),
          updatedAt: now,
        })
        .where(eq(emailOutbox.id, row.id));
      deferredQuota += 1;
      continue;
    }

    let kind: EmailOutboxKind = 'share_notice';
    let clerkInvitationId = row.clerkInvitationId;
    let actionUrl = `${normalizedOrigin}${PAGE_ROUTES.INTERVIEW_LANDING(row.interviewSlug)}`;

    try {
      const resolution = await resolvePathBInvitationLink({
        emailNormalized: row.email,
        slug: row.interviewSlug,
        existingInvitationId: row.clerkInvitationId,
        expiresInDays,
      });
      if (!resolution.hasAccount) {
        kind = 'clerk_invitation';
        clerkInvitationId = resolution.clerkInvitationId;
      }
      actionUrl = resolution.actionUrl;
    } catch (err) {
      const nextAttempts = row.attempts + 1;
      const backoffMin =
        OUTBOX_BACKOFF_MINUTES[Math.min(nextAttempts - 1, OUTBOX_BACKOFF_MINUTES.length - 1)]!;
      const errCode = err instanceof Error ? `clerk_${err.name}` : 'clerk_resolution_failed';
      await db
        .update(emailOutbox)
        .set({
          status: 'failed',
          attempts: nextAttempts,
          errorCode: errCode,
          nextAttemptAt: new Date(now.getTime() + backoffMin * 60_000),
          updatedAt: now,
        })
        .where(eq(emailOutbox.id, row.id));
      failed += 1;
      serverLogger.warn('Failed to resolve Clerk state during share outbox delivery', {
        outboxId: row.id,
        interviewShareId: row.interviewShareId,
        errorCode: errCode,
      });
      continue;
    }

    if (i > 0) {
      await sleep(SHARE_LIMITS.PROVIDER_THROTTLE_MS);
    }

    const delivery = await notifier.send({
      toEmail: row.email,
      kind,
      actionUrl,
      sharedHubUrl,
      expiresInDays,
      idempotencyKey: `share:${row.interviewShareId}:round:${row.dispatchRound}`,
      appOrigin: normalizedOrigin,
      interviewTitle: row.interviewTitle,
      organizerName: row.organizerName,
      socialLinks: socialLinksByTenant.get(row.tenantId) ?? [],
    });

    if (delivery.ok) {
      remainingDailyQuota = Math.max(0, remainingDailyQuota - 1);
      await db.transaction(async (tx) => {
        await tx
          .update(emailOutbox)
          .set({
            kind,
            status: 'sent',
            providerMsgId: delivery.providerMsgId,
            errorCode: null,
            sentAt: now,
            updatedAt: now,
          })
          .where(eq(emailOutbox.id, row.id));

        await tx
          .update(interviewShares)
          .set({
            clerkInvitationId: clerkInvitationId ?? undefined,
            lastNotifiedAt: now,
            updatedAt: now,
          })
          .where(eq(interviewShares.id, row.interviewShareId));
      });
      sent += 1;
    } else {
      const nextAttempts = delivery.retryable
        ? row.attempts + 1
        : SHARE_LIMITS.OUTBOX_MAX_ATTEMPTS;
      const backoffMin =
        OUTBOX_BACKOFF_MINUTES[Math.min(Math.max(nextAttempts - 1, 0), OUTBOX_BACKOFF_MINUTES.length - 1)]!;
      await db
        .update(emailOutbox)
        .set({
          kind,
          status: 'failed',
          attempts: nextAttempts,
          errorCode: delivery.errorCode,
          nextAttemptAt: new Date(now.getTime() + backoffMin * 60_000),
          updatedAt: now,
        })
        .where(eq(emailOutbox.id, row.id));
      failed += 1;
      serverLogger.warn('Share notification delivery failed', {
        outboxId: row.id,
        interviewShareId: row.interviewShareId,
        errorCode: delivery.errorCode,
        attempts: nextAttempts,
      });
    }
  }

  return {
    claimed: claimed.length,
    sent,
    failed,
    skipped,
    deferredQuota,
  };
}

/**
 * Schedules non-blocking inline outbox delivery using Next.js `after()` inside a request lifecycle.
 */
export function scheduleOutboxDrain(options: ProcessOutboxOptions): void {
  try {
    after(async () => {
      try {
        await processPendingOutboxUseCase(options);
      } catch (err) {
        serverLogger.error('Deferred share outbox drain failed', {
          error: err instanceof Error ? err.message : 'unknown_error',
        });
      }
    });
  } catch {
    // No Next request async storage in isolated unit test runs; cron/manual retry handles it cleanly.
  }
}
