import 'server-only';
import { and, eq, inArray, isNotNull, notInArray } from 'drizzle-orm';
import { getDb, interviews, interviewSessions, sessionEvents } from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import type { StorageProviderId } from '@/shared/api';
import type { SessionStatus } from '@/shared/config';

export interface SessionSelfieRecord {
  id: string;
  selfiePath: string | null;
  selfieStorageProvider: StorageProviderId | null;
  selfieMime: string | null;
  selfieSizeBytes: number | null;
  selfieWidth: number | null;
  selfieHeight: number | null;
  selfieCapturedAt: Date | null;
}

export async function findSessionSelfieRecord(
  sessionId: string,
  tenantId?: string,
): Promise<SessionSelfieRecord | null> {
  const db = getDb();
  const conds = [eq(interviewSessions.id, sessionId)];
  if (tenantId) {
    conds.push(eq(interviews.tenantId, tenantId));
  }
  const baseSelect = {
    id: interviewSessions.id,
    selfiePath: interviewSessions.selfiePath,
    selfieStorageProvider: interviewSessions.selfieStorageProvider,
    selfieMime: interviewSessions.selfieMime,
    selfieSizeBytes: interviewSessions.selfieSizeBytes,
    selfieWidth: interviewSessions.selfieWidth,
    selfieHeight: interviewSessions.selfieHeight,
    selfieCapturedAt: interviewSessions.selfieCapturedAt,
  };
  const [row] = tenantId
    ? await db
        .select(baseSelect)
        .from(interviewSessions)
        .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
        .where(and(...conds))
        .limit(1)
    : await db
        .select(baseSelect)
        .from(interviewSessions)
        .where(eq(interviewSessions.id, sessionId))
        .limit(1);

  return row ?? null;
}

export async function updateSessionSelfieTx(input: {
  sessionId: string;
  selfiePath: string;
  selfieStorageProvider: StorageProviderId;
  selfieMime: string;
  selfieSizeBytes: number;
  selfieWidth: number;
  selfieHeight: number;
}): Promise<
  Result<
    {
      previousSelfie: { provider: StorageProviderId; key: string } | null;
      selfieCapturedAt: string;
    },
    AppError
  >
> {
  const db = getDb();

  return db.transaction(async (tx) => {
    const [row] = await tx
      .select({
        status: interviewSessions.status,
        selfiePath: interviewSessions.selfiePath,
        selfieStorageProvider: interviewSessions.selfieStorageProvider,
      })
      .from(interviewSessions)
      .where(eq(interviewSessions.id, input.sessionId))
      .for('update');

    if (!row) {
      return err(appError(ERROR_CODES.SESSION_NOT_FOUND, 'Sesi wawancara tidak ditemukan.', 404));
    }
    if (row.status !== 'in_progress') {
      return err(appError(ERROR_CODES.SESSION_CLOSED, 'Sesi wawancara sudah ditutup.', 409));
    }

    const previousSelfie =
      row.selfiePath && row.selfieStorageProvider
        ? { provider: row.selfieStorageProvider, key: row.selfiePath }
        : null;

    const now = new Date();
    await tx
      .update(interviewSessions)
      .set({
        selfiePath: input.selfiePath,
        selfieStorageProvider: input.selfieStorageProvider,
        selfieMime: input.selfieMime,
        selfieSizeBytes: input.selfieSizeBytes,
        selfieWidth: input.selfieWidth,
        selfieHeight: input.selfieHeight,
        selfieCapturedAt: now,
        lastSeenAt: now,
      })
      .where(eq(interviewSessions.id, input.sessionId));

    await tx.insert(sessionEvents).values({
      sessionId: input.sessionId,
      type: 'session.selfie_captured',
      payload: {
        provider: input.selfieStorageProvider,
        mime: input.selfieMime,
        sizeBytes: input.selfieSizeBytes,
        width: input.selfieWidth,
        height: input.selfieHeight,
      },
    });

    return ok({
      previousSelfie,
      selfieCapturedAt: now.toISOString(),
    });
  });
}

export async function listSelfiesForInterview(
  interviewId: string,
  tenantId?: string,
): Promise<Array<{ provider: StorageProviderId; key: string }>> {
  const db = getDb();
  const conds = [
    eq(interviewSessions.interviewId, interviewId),
    isNotNull(interviewSessions.selfiePath),
  ];
  if (tenantId) {
    conds.push(eq(interviews.tenantId, tenantId));
  }
  const rows = tenantId
    ? await db
        .select({
          selfiePath: interviewSessions.selfiePath,
          selfieStorageProvider: interviewSessions.selfieStorageProvider,
        })
        .from(interviewSessions)
        .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
        .where(and(...conds))
    : await db
        .select({
          selfiePath: interviewSessions.selfiePath,
          selfieStorageProvider: interviewSessions.selfieStorageProvider,
        })
        .from(interviewSessions)
        .where(and(...conds));

  return rows
    .filter((r): r is { selfiePath: string; selfieStorageProvider: StorageProviderId } =>
      Boolean(r.selfiePath && r.selfieStorageProvider),
    )
    .map((r) => ({ provider: r.selfieStorageProvider, key: r.selfiePath }));
}

export async function listAllReferencedSelfiePaths(
  provider?: StorageProviderId,
): Promise<Set<string>> {
  const db = getDb();
  const conds = [isNotNull(interviewSessions.selfiePath)];
  if (provider) {
    conds.push(eq(interviewSessions.selfieStorageProvider, provider));
  }
  const rows = await db
    .select({ selfiePath: interviewSessions.selfiePath })
    .from(interviewSessions)
    .where(and(...conds));

  return new Set(rows.map((r) => r.selfiePath).filter((p): p is string => Boolean(p)));
}

export interface SessionSelfieSource {
  sessionId: string;
  selfiePath: string;
  selfieStorageProvider: StorageProviderId;
  selfieMime: string | null;
  selfieCapturedAt: Date | null;
}

export async function listSelfieSourcesForSessionIds(
  sessionIds: string[],
  tenantId?: string,
): Promise<SessionSelfieSource[]> {
  if (sessionIds.length === 0) return [];
  const db = getDb();
  const conds = [
    inArray(interviewSessions.id, sessionIds),
    isNotNull(interviewSessions.selfiePath),
    isNotNull(interviewSessions.selfieStorageProvider),
  ];
  if (tenantId) {
    conds.push(eq(interviews.tenantId, tenantId));
  }
  const baseSelect = {
    sessionId: interviewSessions.id,
    selfiePath: interviewSessions.selfiePath,
    selfieStorageProvider: interviewSessions.selfieStorageProvider,
    selfieMime: interviewSessions.selfieMime,
    selfieCapturedAt: interviewSessions.selfieCapturedAt,
  };
  const rows = tenantId
    ? await db
        .select(baseSelect)
        .from(interviewSessions)
        .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
        .where(and(...conds))
    : await db.select(baseSelect).from(interviewSessions).where(and(...conds));

  return rows.filter(
    (r): r is SessionSelfieSource => Boolean(r.selfiePath && r.selfieStorageProvider),
  );
}

export interface ProviderSessionSelfieRef {
  sessionId: string;
  sessionStatus: SessionStatus;
  selfiePath: string;
  selfieMime: string | null;
  selfieCapturedAt: Date | null;
  interviewId: string;
  interviewTitle: string;
}

const UNLINK_SESSION_SELFIE_VALUES = {
  selfiePath: null,
  selfieStorageProvider: null,
  selfieMime: null,
  selfieSizeBytes: null,
  selfieWidth: null,
  selfieHeight: null,
  selfieCapturedAt: null,
} as const;

export async function listProviderSessionSelfieRefs(
  provider: StorageProviderId,
  options?: { tenantId?: string; protectedSessionIds?: string[] },
): Promise<ProviderSessionSelfieRef[]> {
  const db = getDb();
  const conds = [
    eq(interviewSessions.selfieStorageProvider, provider),
    isNotNull(interviewSessions.selfiePath),
  ];
  if (options?.tenantId) {
    conds.push(eq(interviews.tenantId, options.tenantId));
  }
  if (options?.protectedSessionIds && options.protectedSessionIds.length > 0) {
    conds.push(notInArray(interviewSessions.id, options.protectedSessionIds));
  }

  const rows = await db
    .select({
      sessionId: interviewSessions.id,
      sessionStatus: interviewSessions.status,
      selfiePath: interviewSessions.selfiePath,
      selfieMime: interviewSessions.selfieMime,
      selfieCapturedAt: interviewSessions.selfieCapturedAt,
      interviewId: interviews.id,
      interviewTitle: interviews.title,
    })
    .from(interviewSessions)
    .innerJoin(interviews, eq(interviewSessions.interviewId, interviews.id))
    .where(and(...conds));

  return rows.filter(
    (r): r is ProviderSessionSelfieRef => Boolean(r.selfiePath),
  );
}

export async function renameSessionSelfiePathForProvider(
  provider: StorageProviderId,
  oldPath: string,
  newPath: string,
): Promise<number> {
  const db = getDb();
  const updated = await db
    .update(interviewSessions)
    .set({ selfiePath: newPath })
    .where(
      and(
        eq(interviewSessions.selfieStorageProvider, provider),
        eq(interviewSessions.selfiePath, oldPath),
      ),
    )
    .returning({ id: interviewSessions.id });
  return updated.length;
}

export async function syncSessionSelfieMetadataByPath(
  provider: StorageProviderId,
  selfiePath: string,
  meta: { mime: string; sizeBytes: number; width: number; height: number },
): Promise<number> {
  const db = getDb();
  const updated = await db
    .update(interviewSessions)
    .set({
      selfieMime: meta.mime,
      selfieSizeBytes: meta.sizeBytes,
      selfieWidth: meta.width,
      selfieHeight: meta.height,
    })
    .where(
      and(
        eq(interviewSessions.selfieStorageProvider, provider),
        eq(interviewSessions.selfiePath, selfiePath),
      ),
    )
    .returning({ id: interviewSessions.id });
  return updated.length;
}

export async function clearSessionSelfieReferencesByPaths(
  provider: StorageProviderId,
  paths: string[],
): Promise<number> {
  if (paths.length === 0) return 0;
  const db = getDb();
  const updated = await db
    .update(interviewSessions)
    .set(UNLINK_SESSION_SELFIE_VALUES)
    .where(
      and(
        eq(interviewSessions.selfieStorageProvider, provider),
        inArray(interviewSessions.selfiePath, paths),
      ),
    )
    .returning({ id: interviewSessions.id });
  return updated.length;
}

export async function clearSessionSelfieReferencesByIds(
  provider: StorageProviderId,
  sessionIds: string[],
): Promise<number> {
  if (sessionIds.length === 0) return 0;
  const db = getDb();
  const updated = await db
    .update(interviewSessions)
    .set(UNLINK_SESSION_SELFIE_VALUES)
    .where(
      and(
        eq(interviewSessions.selfieStorageProvider, provider),
        inArray(interviewSessions.id, sessionIds),
      ),
    )
    .returning({ id: interviewSessions.id });
  return updated.length;
}
