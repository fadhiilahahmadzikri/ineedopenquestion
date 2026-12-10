import 'server-only';
import { and, eq, gte, inArray, ne, sql } from 'drizzle-orm';
import { getInterviewAccessTargetById } from '@/entities/interview/server';
import { invalidateLiveSessionCache } from '@/entities/session/server';
import { normalizeEmailAddress } from '@/shared/auth';
import { SHARE_LIMITS, type InterviewVisibility } from '@/shared/config';
import { hashSessionSecret } from '@/shared/lib/crypto';
import {
  emailOutbox,
  getDb,
  interviews,
  interviewSessions,
  interviewShareAuditLogs,
  interviewShares,
} from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { revokeClerkShareInvitationBestEffort } from './clerk-share.server';
import { countRemainingDailyResendQuota, scheduleOutboxDrain } from './share-outbox.server';

export async function updateInterviewVisibilityUseCase(
  tenantScope: string | undefined,
  actorUserId: string,
  interviewId: string,
  visibility: InterviewVisibility,
): Promise<Result<{ interviewId: string; visibility: InterviewVisibility }, AppError>> {
  const target = await getInterviewAccessTargetById(tenantScope, interviewId);
  if (!target) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }

  if (target.visibility === visibility) {
    return ok({ interviewId: target.id, visibility });
  }

  const db = getDb();
  let inProgressIds: string[] = [];

  await db.transaction(async (tx) => {
    await tx
      .update(interviews)
      .set({ visibility, updatedAt: new Date() })
      .where(and(eq(interviews.id, target.id), eq(interviews.tenantId, target.tenantId)));

    if (visibility === 'private') {
      const activeSessions = await tx
        .select({ id: interviewSessions.id })
        .from(interviewSessions)
        .where(
          and(
            eq(interviewSessions.interviewId, target.id),
            eq(interviewSessions.status, 'in_progress'),
          ),
        );
      inProgressIds = activeSessions.map((s) => s.id);
    }

    await tx.insert(interviewShareAuditLogs).values({
      tenantId: target.tenantId,
      interviewId: target.id,
      actorClerkUserId: actorUserId,
      action: 'visibility_changed',
      metadata: { from: target.visibility, to: visibility },
    });
  });

  for (const sessionId of inProgressIds) {
    invalidateLiveSessionCache(sessionId);
  }

  if (visibility === 'private' && target.status === 'published') {
    scheduleOutboxDrain({ interviewId: target.id });
  }

  return ok({ interviewId: target.id, visibility });
}

export async function inviteInterviewSharesUseCase(input: {
  tenantScope: string | undefined;
  actorUserId: string;
  actorVerifiedEmails: readonly string[];
  interviewId: string;
  emails: readonly string[];
}): Promise<Result<{ invited: Array<{ id: string; email: string; status: 'invited' | 'accepted' }> }, AppError>> {
  const target = await getInterviewAccessTargetById(input.tenantScope, input.interviewId);
  if (!target) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }

  const normalizedUnique = [...new Set(input.emails.map(normalizeEmailAddress))];
  if (normalizedUnique.length === 0 || normalizedUnique.length > SHARE_LIMITS.MAX_RECIPIENTS_PER_CALL) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        `Pilih 1 hingga ${SHARE_LIMITS.MAX_RECIPIENTS_PER_CALL} alamat email yang valid.`,
        400,
      ),
    );
  }

  const actorEmailSet = new Set(input.actorVerifiedEmails.map(normalizeEmailAddress));
  if (normalizedUnique.some((email) => actorEmailSet.has(email))) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        'Anda tidak perlu mengundang alamat email akun Anda sendiri.',
        400,
      ),
    );
  }

  const db = getDb();
  const now = new Date();
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const expiresAt = new Date(now.getTime() + SHARE_LIMITS.INVITE_EXPIRES_DAYS * 24 * 60 * 60 * 1000);

  const txResult = await db.transaction(async (tx) => {
    const [existingShares, dailyCountRow] = await Promise.all([
      tx
        .select()
        .from(interviewShares)
        .where(eq(interviewShares.interviewId, target.id)),
      tx
        .select({ count: sql<number>`count(*)::int` })
        .from(interviewShareAuditLogs)
        .where(
          and(
            eq(interviewShareAuditLogs.tenantId, target.tenantId),
            eq(interviewShareAuditLogs.actorClerkUserId, input.actorUserId),
            eq(interviewShareAuditLogs.action, 'invited'),
            gte(interviewShareAuditLogs.createdAt, twentyFourHoursAgo),
          ),
        ),
    ]);

    const existingByEmail = new Map(existingShares.map((row) => [row.email, row]));
    const currentActiveCount = existingShares.filter((row) => row.status !== 'revoked').length;
    const netNewAdditions = normalizedUnique.filter((email) => {
      const prev = existingByEmail.get(email);
      return !prev || prev.status === 'revoked';
    }).length;

    if (currentActiveCount + netNewAdditions > SHARE_LIMITS.MAX_ACTIVE_SHARES_PER_INTERVIEW) {
      return err(
        appError(
          ERROR_CODES.VALIDATION_ERROR,
          `Batas maksimal ${SHARE_LIMITS.MAX_ACTIVE_SHARES_PER_INTERVIEW} penerima aktif per wawancara tercapai.`,
          400,
        ),
      );
    }

    const dailyInvitesUsed = dailyCountRow[0]?.count ?? 0;
    if (dailyInvitesUsed + netNewAdditions > SHARE_LIMITS.MAX_NEW_INVITES_PER_OWNER_PER_DAY) {
      return err(
        appError(
          ERROR_CODES.RATE_LIMITED,
          'Batas harian undangan wawancara tercapai. Coba lagi dalam 24 jam.',
          429,
        ),
      );
    }

    const shareIdsToDrain: string[] = [];
    const resultItems: Array<{ id: string; email: string; status: 'invited' | 'accepted' }> = [];

    for (const email of normalizedUnique) {
      const prev = existingByEmail.get(email);
      if (prev && prev.status !== 'revoked') {
        resultItems.push({ id: prev.id, email: prev.email, status: prev.status });
        continue;
      }

      const [upserted] = await tx
        .insert(interviewShares)
        .values({
          tenantId: target.tenantId,
          interviewId: target.id,
          email,
          status: 'invited',
          invitedByClerkUserId: input.actorUserId,
          invitedAt: now,
          expiresAt,
        })
        .onConflictDoUpdate({
          target: [interviewShares.interviewId, interviewShares.email],
          set: {
            status: 'invited',
            clerkInvitationId: null,
            invitedByClerkUserId: input.actorUserId,
            invitedAt: now,
            acceptedByClerkUserId: null,
            acceptedAt: null,
            revokedByClerkUserId: null,
            revokedAt: null,
            expiresAt,
            updatedAt: now,
          },
        })
        .returning({ id: interviewShares.id, email: interviewShares.email });

      if (!upserted) {
        throw new Error('Failed to upsert interview share.');
      }

      const [maxRoundRow] = await tx
        .select({ maxRound: sql<number>`coalesce(max(${emailOutbox.dispatchRound}), 0)::int` })
        .from(emailOutbox)
        .where(eq(emailOutbox.interviewShareId, upserted.id));
      const nextRound = (maxRoundRow?.maxRound ?? 0) + 1;

      await tx.insert(emailOutbox).values({
        tenantId: target.tenantId,
        interviewShareId: upserted.id,
        kind: 'share_notice',
        status: 'pending',
        dispatchRound: nextRound,
        nextAttemptAt: now,
      });

      await tx.insert(interviewShareAuditLogs).values({
        tenantId: target.tenantId,
        interviewId: target.id,
        actorClerkUserId: input.actorUserId,
        action: 'invited',
        emailHmac: hashSessionSecret(email),
        metadata: { shareId: upserted.id, round: nextRound },
      });

      shareIdsToDrain.push(upserted.id);
      resultItems.push({ id: upserted.id, email: upserted.email, status: 'invited' });
    }

    return ok({ resultItems, shareIdsToDrain });
  });

  if (!txResult.ok) return txResult;

  if (
    txResult.value.shareIdsToDrain.length > 0 &&
    target.visibility === 'private' &&
    target.status === 'published'
  ) {
    scheduleOutboxDrain({ shareIds: txResult.value.shareIdsToDrain });
  }

  return ok({ invited: txResult.value.resultItems });
}

export async function resendInterviewShareUseCase(input: {
  tenantScope: string | undefined;
  actorUserId: string;
  interviewId: string;
  shareId: string;
}): Promise<Result<{ queued: true; nextRetryAllowedAt: string }, AppError>> {
  const target = await getInterviewAccessTargetById(input.tenantScope, input.interviewId);
  if (!target) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }

  const db = getDb();
  const [share] = await db
    .select()
    .from(interviewShares)
    .where(and(eq(interviewShares.id, input.shareId), eq(interviewShares.interviewId, target.id)))
    .limit(1);

  if (!share) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Penerima undangan tidak ditemukan.', 404));
  }
  if (share.status === 'revoked') {
    return err(
      appError(
        ERROR_CODES.CONFLICT,
        'Akses penerima telah dicabut. Undang kembali untuk mengaktifkan akses.',
        409,
      ),
    );
  }
  if (target.status !== 'published') {
    return err(
      appError(
        ERROR_CODES.CONFLICT,
        'Wawancara belum berstatus Terbit. Terbitkan wawancara untuk mengirim ulang undangan privat.',
        409,
      ),
    );
  }
  if (target.visibility !== 'private') {
    return err(
      appError(
        ERROR_CODES.CONFLICT,
        'Wawancara sedang berstatus Publik. Ubah visibilitas ke Privat terlebih dahulu untuk mengirim ulang undangan.',
        409,
      ),
    );
  }

  const now = new Date();
  if (
    share.lastNotifiedAt &&
    now.getTime() - share.lastNotifiedAt.getTime() < SHARE_LIMITS.RESEND_COOLDOWN_MS
  ) {
    const nextRetry = new Date(
      share.lastNotifiedAt.getTime() + SHARE_LIMITS.RESEND_COOLDOWN_MS,
    ).toISOString();
    return err(
      appError(
        ERROR_CODES.RATE_LIMITED,
        'Pengiriman ulang hanya dapat dilakukan setiap 1 jam per penerima.',
        429,
        { nextRetryAllowedAt: nextRetry },
      ),
    );
  }

  const remainingQuota = await countRemainingDailyResendQuota();
  if (remainingQuota <= 0) {
    return err(
      appError(
        ERROR_CODES.RATE_LIMITED,
        'Kuota pengiriman email harian (90/hari) sudah penuh. Coba lagi besok.',
        429,
      ),
    );
  }

  await db.transaction(async (tx) => {
    const [maxRoundRow] = await tx
      .select({ maxRound: sql<number>`coalesce(max(${emailOutbox.dispatchRound}), 0)::int` })
      .from(emailOutbox)
      .where(eq(emailOutbox.interviewShareId, share.id));
    const nextRound = (maxRoundRow?.maxRound ?? 0) + 1;

    await tx
      .update(emailOutbox)
      .set({ status: 'skipped', errorCode: 'superseded_by_resend', updatedAt: now })
      .where(
        and(
          eq(emailOutbox.interviewShareId, share.id),
          inArray(emailOutbox.status, ['pending', 'failed']),
        ),
      );

    await tx.insert(emailOutbox).values({
      tenantId: target.tenantId,
      interviewShareId: share.id,
      kind: 'share_notice',
      status: 'pending',
      dispatchRound: nextRound,
      nextAttemptAt: now,
    });

    await tx.insert(interviewShareAuditLogs).values({
      tenantId: target.tenantId,
      interviewId: target.id,
      actorClerkUserId: input.actorUserId,
      action: 'resent',
      emailHmac: hashSessionSecret(share.email),
      metadata: { shareId: share.id, round: nextRound },
    });
  });

  scheduleOutboxDrain({ shareIds: [share.id] });

  return ok({
    queued: true,
    nextRetryAllowedAt: new Date(now.getTime() + SHARE_LIMITS.RESEND_COOLDOWN_MS).toISOString(),
  });
}

export async function revokeInterviewSharesUseCase(input: {
  tenantScope: string | undefined;
  actorUserId: string;
  interviewId: string;
  shareIds: readonly string[];
}): Promise<Result<{ revokedCount: number; blockedSessionCount: number }, AppError>> {
  const target = await getInterviewAccessTargetById(input.tenantScope, input.interviewId);
  if (!target) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }

  const uniqueShareIds = [...new Set(input.shareIds)];
  if (uniqueShareIds.length === 0) {
    return ok({ revokedCount: 0, blockedSessionCount: 0 });
  }

  const db = getDb();
  const now = new Date();
  let clerkInvitationsToRevoke: string[] = [];
  let blockedSessionIds: string[] = [];
  let revokedCount = 0;

  await db.transaction(async (tx) => {
    const revokedRows = await tx
      .update(interviewShares)
      .set({
        status: 'revoked',
        revokedByClerkUserId: input.actorUserId,
        revokedAt: now,
        updatedAt: now,
      })
      .where(
        and(
          eq(interviewShares.interviewId, target.id),
          inArray(interviewShares.id, uniqueShareIds),
          ne(interviewShares.status, 'revoked'),
        ),
      )
      .returning({
        id: interviewShares.id,
        email: interviewShares.email,
        clerkInvitationId: interviewShares.clerkInvitationId,
      });

    revokedCount = revokedRows.length;
    clerkInvitationsToRevoke = revokedRows
      .map((r) => r.clerkInvitationId)
      .filter((id): id is string => Boolean(id));

    await tx
      .update(emailOutbox)
      .set({
        status: 'skipped',
        errorCode: 'share_revoked',
        updatedAt: now,
      })
      .where(
        and(
          inArray(emailOutbox.interviewShareId, uniqueShareIds),
          inArray(emailOutbox.status, ['pending', 'failed']),
        ),
      );

    const blockedSessions = await tx
      .update(interviewSessions)
      .set({
        status: 'blocked',
        blockedAt: now,
        lastSeenAt: now,
      })
      .where(
        and(
          eq(interviewSessions.interviewId, target.id),
          inArray(interviewSessions.interviewShareId, uniqueShareIds),
          eq(interviewSessions.status, 'in_progress'),
        ),
      )
      .returning({ id: interviewSessions.id });

    blockedSessionIds = blockedSessions.map((s) => s.id);

    if (revokedRows.length > 0) {
      await tx.insert(interviewShareAuditLogs).values(
        revokedRows.map((row) => ({
          tenantId: target.tenantId,
          interviewId: target.id,
          actorClerkUserId: input.actorUserId,
          action: 'revoked' as const,
          emailHmac: hashSessionSecret(row.email),
          metadata: { shareId: row.id },
        })),
      );
    }

    if (blockedSessionIds.length > 0) {
      await tx.insert(interviewShareAuditLogs).values(
        blockedSessionIds.map((sessionId) => ({
          tenantId: target.tenantId,
          interviewId: target.id,
          actorClerkUserId: input.actorUserId,
          action: 'session_blocked' as const,
          metadata: { sessionId, reason: 'owner_revoked' },
        })),
      );
    }
  });

  for (const sessionId of blockedSessionIds) {
    invalidateLiveSessionCache(sessionId);
  }
  await Promise.allSettled(
    clerkInvitationsToRevoke.map((invitationId) => revokeClerkShareInvitationBestEffort(invitationId)),
  );

  return ok({
    revokedCount,
    blockedSessionCount: blockedSessionIds.length,
  });
}
