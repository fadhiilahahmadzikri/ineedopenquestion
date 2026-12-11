import 'server-only';
import { and, asc, desc, eq, ilike, inArray, ne, or, sql } from 'drizzle-orm';
import { getInterviewAccessTargetById } from '@/entities/interview/server';
import { normalizeEmailAddress } from '@/shared/auth';
import {
  ADMIN_SESSIONS_DEFAULT_PAGE_SIZE,
  ADMIN_SESSIONS_MAX_PAGE_SIZE,
  SHARE_LIMITS,
  type InterviewShareStatus,
} from '@/shared/config';
import {
  emailOutbox,
  getDb,
  interviews,
  interviewShares,
  workspaces,
} from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type {
  InterviewShareListItem,
  InterviewSharingOverview,
  SentInvitationListItem,
  SentInvitationsOverview,
  SharedWithMeItem,
} from '../model/contracts';
import { countRemainingDailyResendQuota, scheduleOutboxDrain } from './share-outbox.server';

export type { SharedWithMeItem };

export interface ListSentInvitationsFilter {
  tenantId?: string;
  interviewId?: string;
  status?: InterviewShareStatus;
  query?: string;
  page?: number;
  pageSize?: number;
}

function resolveResendAvailableAt(lastNotifiedAt: Date | null): string | null {
  return lastNotifiedAt !== null
    ? new Date(lastNotifiedAt.getTime() + SHARE_LIMITS.RESEND_COOLDOWN_MS).toISOString()
    : null;
}

function buildLatestOutboxMap<T extends { interviewShareId: string }>(
  outboxRows: readonly T[],
): Map<string, T> {
  const map = new Map<string, T>();
  for (const row of outboxRows) {
    if (!map.has(row.interviewShareId)) {
      map.set(row.interviewShareId, row);
    }
  }
  return map;
}

export async function listInterviewSharesForAdminUseCase(
  tenantScope: string | undefined,
  interviewId: string,
): Promise<Result<InterviewSharingOverview, AppError>> {
  const target = await getInterviewAccessTargetById(tenantScope, interviewId);
  if (!target) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }

  const db = getDb();
  const [shareRows, outboxRows, dailyResendRemaining] = await Promise.all([
    db
      .select()
      .from(interviewShares)
      .where(eq(interviewShares.interviewId, target.id))
      .orderBy(desc(interviewShares.createdAt)),
    db
      .select()
      .from(emailOutbox)
      .where(eq(emailOutbox.tenantId, target.tenantId))
      .orderBy(desc(emailOutbox.dispatchRound), desc(emailOutbox.id)),
    countRemainingDailyResendQuota(),
  ]);

  const latestOutboxByShare = buildLatestOutboxMap(outboxRows);

  let hasDueRetry = false;
  const items: InterviewShareListItem[] = shareRows.map((share) => {
    const outbox = latestOutboxByShare.get(share.id);
    if (
      share.status !== 'revoked' &&
      outbox &&
      (outbox.status === 'pending' || outbox.status === 'failed') &&
      outbox.attempts < SHARE_LIMITS.OUTBOX_MAX_ATTEMPTS &&
      outbox.nextAttemptAt.getTime() <= Date.now()
    ) {
      hasDueRetry = true;
    }

    return {
      id: share.id,
      email: share.email,
      status: share.status,
      invitedAt: share.invitedAt?.toISOString() ?? null,
      acceptedAt: share.acceptedAt?.toISOString() ?? null,
      revokedAt: share.revokedAt?.toISOString() ?? null,
      lastNotifiedAt: share.lastNotifiedAt?.toISOString() ?? null,
      expiresAt: share.expiresAt?.toISOString() ?? null,
      outboxStatus: outbox?.status ?? null,
      outboxErrorCode: outbox?.errorCode ?? null,
      resendAvailableAt: resolveResendAvailableAt(share.lastNotifiedAt),
    };
  });

  if (hasDueRetry && target.visibility === 'private' && target.status === 'published') {
    scheduleOutboxDrain({ interviewId: target.id });
  }

  const activeShareCount = shareRows.filter((s) => s.status !== 'revoked').length;
  return ok({
    interviewId: target.id,
    slug: target.slug,
    visibility: target.visibility,
    activeShareCount,
    maxActiveShares: SHARE_LIMITS.MAX_ACTIVE_SHARES_PER_INTERVIEW,
    dailyResendRemaining,
    items,
  });
}

export async function listSharedWithMeInterviewsUseCase(
  verifiedEmails: readonly string[],
): Promise<SharedWithMeItem[]> {
  const normalized = [...new Set(verifiedEmails.map(normalizeEmailAddress).filter(Boolean))];
  if (normalized.length === 0) return [];

  const db = getDb();
  const rows = await db
    .select({
      interviewId: interviews.id,
      slug: interviews.slug,
      title: interviews.title,
      organizerName: workspaces.name,
      expiresAt: interviewShares.expiresAt,
      invitedAt: interviewShares.invitedAt,
    })
    .from(interviewShares)
    .innerJoin(interviews, eq(interviewShares.interviewId, interviews.id))
    .innerJoin(workspaces, eq(interviews.tenantId, workspaces.id))
    .where(
      and(
        inArray(interviewShares.email, normalized),
        ne(interviewShares.status, 'revoked'),
        eq(interviews.status, 'published'),
        eq(interviews.visibility, 'private'),
        eq(workspaces.status, 'active'),
        sql`(${interviewShares.expiresAt} is null or ${interviewShares.expiresAt} > now())`,
      ),
    )
    .orderBy(desc(interviewShares.invitedAt), desc(interviewShares.createdAt));

  return rows.map((row) => ({
    interviewId: row.interviewId,
    slug: row.slug,
    title: row.title,
    organizerName: row.organizerName,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    invitedAt: row.invitedAt?.toISOString() ?? null,
  }));
}

export async function listSentInvitationsForAdminUseCase(
  filters: ListSentInvitationsFilter,
): Promise<SentInvitationsOverview> {
  const db = getDb();
  const pageSize = Math.min(
    ADMIN_SESSIONS_MAX_PAGE_SIZE,
    Math.max(1, filters.pageSize ?? ADMIN_SESSIONS_DEFAULT_PAGE_SIZE),
  );
  const requestedPage = Math.max(1, filters.page ?? 1);

  const conditions = [];
  if (filters.tenantId) {
    conditions.push(eq(interviewShares.tenantId, filters.tenantId));
  }
  if (filters.interviewId) {
    conditions.push(eq(interviewShares.interviewId, filters.interviewId));
  }
  if (filters.status) {
    conditions.push(eq(interviewShares.status, filters.status));
  }
  const trimmedQuery = filters.query?.trim();
  if (trimmedQuery) {
    const escaped = trimmedQuery.replace(/[%_\\]/g, '\\$&');
    const pattern = `%${escaped}%`;
    conditions.push(or(ilike(interviewShares.email, pattern), ilike(interviews.title, pattern)));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRows, dailyResendRemaining] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(interviewShares)
      .innerJoin(interviews, eq(interviewShares.interviewId, interviews.id))
      .innerJoin(workspaces, eq(interviewShares.tenantId, workspaces.id))
      .where(whereClause),
    countRemainingDailyResendQuota(),
  ]);

  const totalCount = countRows[0]?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize));
  const safePage = Math.min(requestedPage, totalPages);
  const offset = (safePage - 1) * pageSize;

  const rows =
    totalCount === 0
      ? []
      : await db
          .select({
            shareId: interviewShares.id,
            tenantId: interviewShares.tenantId,
            tenantName: workspaces.name,
            interviewId: interviews.id,
            interviewTitle: interviews.title,
            interviewSlug: interviews.slug,
            interviewVisibility: interviews.visibility,
            interviewStatus: interviews.status,
            email: interviewShares.email,
            status: interviewShares.status,
            invitedAt: interviewShares.invitedAt,
            acceptedAt: interviewShares.acceptedAt,
            revokedAt: interviewShares.revokedAt,
            lastNotifiedAt: interviewShares.lastNotifiedAt,
            expiresAt: interviewShares.expiresAt,
          })
          .from(interviewShares)
          .innerJoin(interviews, eq(interviewShares.interviewId, interviews.id))
          .innerJoin(workspaces, eq(interviewShares.tenantId, workspaces.id))
          .where(whereClause)
          .orderBy(
            asc(interviews.title),
            asc(interviews.id),
            desc(interviewShares.invitedAt),
            desc(interviewShares.createdAt),
            desc(interviewShares.id),
          )
          .limit(pageSize)
          .offset(offset);

  const shareIds = rows.map((row) => row.shareId);
  const outboxRows =
    shareIds.length > 0
      ? await db
          .select({
            interviewShareId: emailOutbox.interviewShareId,
            status: emailOutbox.status,
            errorCode: emailOutbox.errorCode,
          })
          .from(emailOutbox)
          .where(inArray(emailOutbox.interviewShareId, shareIds))
          .orderBy(desc(emailOutbox.dispatchRound), desc(emailOutbox.id))
      : [];

  const latestOutboxByShare = buildLatestOutboxMap(outboxRows);

  const items: SentInvitationListItem[] = rows.map((row) => {
    const outbox = latestOutboxByShare.get(row.shareId);
    return {
      shareId: row.shareId,
      tenantId: row.tenantId,
      tenantName: row.tenantName,
      interviewId: row.interviewId,
      interviewTitle: row.interviewTitle,
      interviewSlug: row.interviewSlug,
      interviewVisibility: row.interviewVisibility,
      interviewStatus: row.interviewStatus,
      email: row.email,
      status: row.status,
      invitedAt: row.invitedAt?.toISOString() ?? null,
      acceptedAt: row.acceptedAt?.toISOString() ?? null,
      revokedAt: row.revokedAt?.toISOString() ?? null,
      lastNotifiedAt: row.lastNotifiedAt?.toISOString() ?? null,
      expiresAt: row.expiresAt?.toISOString() ?? null,
      outboxStatus: outbox?.status ?? null,
      outboxErrorCode: outbox?.errorCode ?? null,
      resendAvailableAt: resolveResendAvailableAt(row.lastNotifiedAt),
    };
  });

  return {
    dailyResendRemaining,
    totalCount,
    page: safePage,
    pageSize,
    totalPages,
    items,
  };
}
