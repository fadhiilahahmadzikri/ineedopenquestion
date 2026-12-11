import 'server-only';
import { and, eq, inArray } from 'drizzle-orm';
import {
  archiveDestinations,
  getDb,
  interviewArchiveDestinations,
  interviews,
} from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';

type DbTransaction = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0];

export interface InterviewDestinationLink {
  interviewId: string;
  destinationId: string;
  isActive: boolean;
}

/**
 * Authoritative transactional helper synchronizing active interview-to-destination links
 * for one destination after verifying tenant ownership.
 */
export async function syncDestinationInterviewLinksTx(
  tx: DbTransaction,
  tenantId: string,
  destinationId: string,
  requestedInterviewIds: readonly string[],
): Promise<string[]> {
  const uniqueRequestedIds = [...new Set(requestedInterviewIds)];
  const ownedInterviewIds =
    uniqueRequestedIds.length > 0
      ? (
          await tx
            .select({ id: interviews.id })
            .from(interviews)
            .where(
              and(eq(interviews.tenantId, tenantId), inArray(interviews.id, uniqueRequestedIds)),
            )
        ).map((row) => row.id)
      : [];

  await tx
    .delete(interviewArchiveDestinations)
    .where(eq(interviewArchiveDestinations.destinationId, destinationId));

  if (ownedInterviewIds.length > 0) {
    await tx.insert(interviewArchiveDestinations).values(
      ownedInterviewIds.map((interviewId) => ({
        interviewId,
        destinationId,
        isActive: true,
      })),
    );
  }

  return ownedInterviewIds;
}

export async function replaceInterviewDestinationsUseCase(
  tenantId: string,
  interviewId: string,
  destinationIds: string[],
): Promise<Result<string[], AppError>> {
  const db = getDb();
  const requestedIds = [...new Set(destinationIds)];

  const [ownedInterview] = await db
    .select({ id: interviews.id })
    .from(interviews)
    .where(and(eq(interviews.id, interviewId), eq(interviews.tenantId, tenantId)))
    .limit(1);

  if (!ownedInterview) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }

  const ownedDestRows =
    requestedIds.length > 0
      ? await db
          .select({ id: archiveDestinations.id })
          .from(archiveDestinations)
          .where(
            and(
              eq(archiveDestinations.tenantId, tenantId),
              inArray(archiveDestinations.id, requestedIds),
            ),
          )
      : [];
  const uniqueIds = ownedDestRows.map((d) => d.id);

  await db.transaction(async (tx) => {
    await tx
      .delete(interviewArchiveDestinations)
      .where(eq(interviewArchiveDestinations.interviewId, interviewId));

    if (uniqueIds.length > 0) {
      await tx.insert(interviewArchiveDestinations).values(
        uniqueIds.map((destinationId) => ({
          interviewId,
          destinationId,
          isActive: true,
        })),
      );
    }
  });

  return ok(uniqueIds);
}

export async function toggleInterviewDestinationLinkUseCase(
  tenantId: string,
  interviewId: string,
  destinationId: string,
  isActive: boolean,
): Promise<Result<InterviewDestinationLink, AppError>> {
  const db = getDb();
  const [[ownedInterview], [ownedDest]] = await Promise.all([
    db
      .select({ id: interviews.id })
      .from(interviews)
      .where(and(eq(interviews.id, interviewId), eq(interviews.tenantId, tenantId)))
      .limit(1),
    db
      .select({ id: archiveDestinations.id })
      .from(archiveDestinations)
      .where(and(eq(archiveDestinations.id, destinationId), eq(archiveDestinations.tenantId, tenantId)))
      .limit(1),
  ]);

  if (!ownedInterview) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }
  if (!ownedDest) {
    return err(appError(ERROR_CODES.VALIDATION_ERROR, 'Saluran tujuan tidak ditemukan.', 404));
  }

  const now = new Date();
  await db
    .insert(interviewArchiveDestinations)
    .values({
      interviewId,
      destinationId,
      isActive,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: [
        interviewArchiveDestinations.interviewId,
        interviewArchiveDestinations.destinationId,
      ],
      set: { isActive, updatedAt: now },
    });

  return ok({ interviewId, destinationId, isActive });
}
