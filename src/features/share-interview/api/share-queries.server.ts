import 'server-only';
import { and, desc, eq, inArray, ne, sql } from 'drizzle-orm';
import { getInterviewAccessTargetById } from '@/entities/interview/server';
import { normalizeEmailAddress } from '@/shared/auth';
import { SHARE_LIMITS } from '@/shared/config';
import {
  emailOutbox,
  getDb,
  interviews,
  interviewShares,
  workspaces,
} from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type { InterviewShareListItem, InterviewSharingOverview } from '../model/contracts';
import { countRemainingDailyResendQuota, scheduleOutboxDrain } from './share-outbox.server';

export interface SharedWithMeItem {
  interviewId: string;
  slug: string;
  title: string;
  organizerName: string;
  expiresAt: string | null;
  invitedAt: string | null;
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

  const latestOutboxByShare = new Map<string, (typeof outboxRows)[number]>();
  for (const row of outboxRows) {
    if (!latestOutboxByShare.has(row.interviewShareId)) {
      latestOutboxByShare.set(row.interviewShareId, row);
    }
  }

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

    const resendAvailableAt =
      share.lastNotifiedAt !== null
        ? new Date(share.lastNotifiedAt.getTime() + SHARE_LIMITS.RESEND_COOLDOWN_MS).toISOString()
        : null;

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
      resendAvailableAt,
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
