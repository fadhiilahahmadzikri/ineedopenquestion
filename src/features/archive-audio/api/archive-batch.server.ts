import 'server-only';
import { desc, eq } from 'drizzle-orm';
import type {
  AudioStorageStats,
  SupabaseDatabaseQuotaStats,
  UnarchivedAudioCandidate,
} from '@/entities/answer';
import {
  countPendingBackupForDestinations,
  getAudioStorageStats,
  getSupabaseDatabaseQuotaStats,
  listAnswersForSessionIds,
  listUnarchivedAudioCandidates,
  markAnswersAudioArchivedTx,
} from '@/entities/answer/server';
import { listInterviewsForAdmin, type AdminInterviewSummary } from '@/entities/interview/server';
import {
  hydrateExportSessions,
  listExportableSessionsByIds,
  listLiveProtectedSessionIdsBestEffort,
  listSelfieSourcesForSessionIds,
  type ExportSessionRecord,
  type SessionSelfieSource,
} from '@/entities/session/server';
import { ARCHIVE_LIMITS } from '@/shared/config';
import { archiveBatches, getDb } from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { err, ok, type Result } from '@/shared/lib/result';
import type { StorageProviderId } from '@/shared/api';
import {
  getStorageDriverById,
  removeObjectsAcrossProviders,
  type StorageObjectRef,
} from '@/shared/api/server';
import type {
  ArchiveBatchRunResult,
  ArchiveBatchSummary,
  ArchiveDestinationConfig,
  MaskedDestination,
} from '../model/types';
import {
  buildArchiveZipPayloads,
  buildQuestionOrdinalMap,
  downloadCandidatesConcurrently,
  downloadSessionSelfiesConcurrently,
} from './archive-batch-zip.server';
import type { RunArchiveBatchInput } from './contracts';
import type { InterviewDestinationLink } from './destination-links.server';
import {
  listAllInterviewDestinationLinks,
  listDecryptedDestinationsByIds,
  listMaskedDestinations,
  type DecryptedDestination,
} from './destinations.server';
import { createArchiveTransport } from './transports/transport-factory';
import type { ArchiveTransport } from './transports/transport.interface';

export interface ArchiveBatchDeps {
  downloadAudio: (path: string, provider: StorageProviderId) => Promise<Uint8Array | null>;
  downloadSelfie?: (path: string, provider: StorageProviderId) => Promise<Uint8Array | null>;
  listSelfieSources?: (sessionIds: string[], tenantId?: string) => Promise<SessionSelfieSource[]>;
  removeObjects: (items: StorageObjectRef[]) => Promise<void>;
  createTransport: (config: ArchiveDestinationConfig) => ArchiveTransport;
  loadSessionsForExport?: (
    sessionIds: string[],
    includeHistory: boolean,
    tenantId?: string,
  ) => Promise<ExportSessionRecord[]>;
}

async function downloadObjectFromDriver(
  kind: StorageObjectRef['kind'],
  key: string,
  provider: StorageProviderId,
): Promise<Uint8Array | null> {
  const driverRes = getStorageDriverById(provider);
  if (!driverRes.ok) {
    throw new Error(driverRes.error.message);
  }
  const res = await driverRes.value.download({ kind, key });
  if (!res.ok) {
    throw new Error(res.error.message);
  }
  return res.value;
}

async function defaultLoadSessionsForExport(
  sessionIds: string[],
  includeHistory: boolean,
  tenantId?: string,
): Promise<ExportSessionRecord[]> {
  const [sessionRows, answersBySession] = await Promise.all([
    listExportableSessionsByIds(sessionIds, tenantId),
    listAnswersForSessionIds(sessionIds, includeHistory),
  ]);
  return hydrateExportSessions(sessionRows, answersBySession);
}

const DEFAULT_ARCHIVE_DEPS: ArchiveBatchDeps = {
  downloadAudio: (objectPath, provider) => downloadObjectFromDriver('audio', objectPath, provider),
  downloadSelfie: (objectPath, provider) => downloadObjectFromDriver('image', objectPath, provider),
  listSelfieSources: listSelfieSourcesForSessionIds,
  removeObjects: async (items) => {
    if (items.length === 0) return;
    const rmRes = await removeObjectsAcrossProviders(items);
    if (rmRes.failed.length > 0) {
      throw new Error(rmRes.failed[0]!.error.message);
    }
  },
  createTransport: createArchiveTransport,
  loadSessionsForExport: defaultLoadSessionsForExport,
};

function selectBoundedBatch(candidates: UnarchivedAudioCandidate[]): UnarchivedAudioCandidate[] {
  const selected: UnarchivedAudioCandidate[] = [];
  let runningBytes = 0;

  for (const item of candidates) {
    if (
      selected.length > 0 &&
      runningBytes + item.audioSizeBytes > ARCHIVE_LIMITS.BATCH_MAX_RAW_BYTES
    ) {
      break;
    }
    selected.push(item);
    runningBytes += item.audioSizeBytes;
  }

  return selected;
}

export function groupSessionEvents(
  items: Array<{ sessionId: string; audioSizeBytes: number }>,
): Array<{ sessionId: string; fileCount: number; freedBytes: number }> {
  const bySession = new Map<string, { fileCount: number; freedBytes: number }>();
  for (const item of items) {
    const prev = bySession.get(item.sessionId) ?? { fileCount: 0, freedBytes: 0 };
    bySession.set(item.sessionId, {
      fileCount: prev.fileCount + 1,
      freedBytes: prev.freedBytes + item.audioSizeBytes,
    });
  }
  return [...bySession.entries()].map(([sessionId, v]) => ({
    sessionId,
    fileCount: v.fileCount,
    freedBytes: v.freedBytes,
  }));
}

export async function listArchiveBatches(
  tenantId?: string,
  limit = 30,
): Promise<ArchiveBatchSummary[]> {
  const db = getDb();
  const base = db.select().from(archiveBatches);
  const rows = tenantId
    ? await base
        .where(eq(archiveBatches.tenantId, tenantId))
        .orderBy(desc(archiveBatches.createdAt))
        .limit(limit)
    : await base.orderBy(desc(archiveBatches.createdAt)).limit(limit);

  return rows.map((row) => ({
    id: row.id,
    interviewId: row.interviewId,
    destinationIds: row.destinationIds,
    status: row.status,
    fileCount: row.fileCount,
    totalAudioBytes: Number(row.totalAudioBytes),
    zipPartCount: row.zipPartCount,
    deletedFromStorage: row.deletedFromStorage,
    errorMessage: row.errorMessage,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
  }));
}

export async function getArchiveOverviewUseCase(
  readTenantId: string | undefined,
  destinationsTenantId: string,
): Promise<{
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
  destinations: MaskedDestination[];
  batches: ArchiveBatchSummary[];
  interviews: AdminInterviewSummary[];
  interviewLinks: InterviewDestinationLink[];
  pendingCounts: Record<string, { files: number; bytes: number }>;
}> {
  const protectedIdsPromise = listLiveProtectedSessionIdsBestEffort(undefined, readTenantId);
  const [stats, dbStats, destinations, batches, interviews, interviewLinks] = await Promise.all([
    protectedIdsPromise.then((ids) => getAudioStorageStats(undefined, ids, readTenantId)),
    protectedIdsPromise.then((ids) => getSupabaseDatabaseQuotaStats(ids, readTenantId)),
    listMaskedDestinations(destinationsTenantId),
    listArchiveBatches(readTenantId),
    listInterviewsForAdmin(readTenantId),
    listAllInterviewDestinationLinks(destinationsTenantId),
  ]);

  const linkedByDest = new Map<string, string[]>();
  for (const link of interviewLinks) {
    if (!link.isActive) continue;
    const list = linkedByDest.get(link.destinationId) ?? [];
    list.push(link.interviewId);
    linkedByDest.set(link.destinationId, list);
  }

  const pendingCounts = await countPendingBackupForDestinations(
    destinations.map((dest) => ({
      id: dest.id,
      linkedInterviewIds: linkedByDest.get(dest.id) ?? [],
    })),
    readTenantId,
  );

  return { stats, dbStats, destinations, batches, interviews, interviewLinks, pendingCounts };
}

function resolveTargetInterviewIds(input: RunArchiveBatchInput): string[] | undefined {
  if (input.interviewIds && input.interviewIds.length > 0) {
    return [...new Set(input.interviewIds)];
  }
  return input.interviewId ? [input.interviewId] : undefined;
}

async function resolveRemainingCounts(options: {
  tenantId: string;
  backupTargetDestinationId?: string;
  targetInterviewIds?: string[];
  input: RunArchiveBatchInput;
}): Promise<{ remainingFiles: number; remainingBytes: number }> {
  if (options.backupTargetDestinationId) {
    const counts = await countPendingBackupForDestinations(
      [
        {
          id: options.backupTargetDestinationId,
          linkedInterviewIds: options.targetInterviewIds ?? [],
        },
      ],
      options.tenantId,
    );
    const entry = counts[options.backupTargetDestinationId];
    return {
      remainingFiles: entry?.files ?? 0,
      remainingBytes: entry?.bytes ?? 0,
    };
  }

  return countRemainingForInput(
    await getAudioStorageStats(options.targetInterviewIds, [], options.tenantId),
    options.input,
  );
}

function countRemainingForInput(
  stats: AudioStorageStats,
  input: Pick<RunArchiveBatchInput, 'includeAbandoned' | 'includeInProgress'>,
): { remainingFiles: number; remainingBytes: number } {
  let remainingFiles = stats.unarchivedCompletedCount;
  let remainingBytes = stats.unarchivedCompletedBytes;
  if (input.includeAbandoned) {
    remainingFiles += stats.unarchivedAbandonedCount;
    remainingBytes += stats.unarchivedAbandonedBytes;
  }
  if (input.includeInProgress) {
    remainingFiles += stats.unarchivedInProgressCount;
    remainingBytes += stats.unarchivedInProgressBytes;
  }
  return { remainingFiles, remainingBytes };
}

export async function runAudioArchiveBatchUseCase(
  tenantId: string,
  adminUserId: string,
  input: RunArchiveBatchInput,
  deps: ArchiveBatchDeps = DEFAULT_ARCHIVE_DEPS,
): Promise<Result<ArchiveBatchRunResult, AppError>> {
  if (input.includeInProgress && input.deleteAfterSend) {
    return err(
      appError(
        ERROR_CODES.VALIDATION_ERROR,
        'Sesi yang masih berlangsung tidak boleh dihapus dari penyimpanan.',
        400,
      ),
    );
  }

  let destRows: DecryptedDestination[];
  try {
    destRows = await listDecryptedDestinationsByIds(input.destinationIds, tenantId);
  } catch (error) {
    return err(
      appError(
        ERROR_CODES.INTERNAL_ERROR,
        error instanceof Error ? error.message : 'Failed to load archive destination credentials.',
        500,
      ),
    );
  }
  const enabledDestinations = destRows.filter((d) => d.isEnabled);
  if (enabledDestinations.length === 0) {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, 'At least one enabled destination is required.', 400),
    );
  }

  const targetInterviewIds = resolveTargetInterviewIds(input);
  const backupTargetDestinationId =
    !input.deleteAfterSend && enabledDestinations.length === 1
      ? enabledDestinations[0]?.id
      : undefined;

  const rawCandidates = await listUnarchivedAudioCandidates({
    tenantId,
    interviewIds: targetInterviewIds,
    backupTargetDestinationId,
    includeAbandoned: input.includeAbandoned,
    includeInProgress: input.includeInProgress,
    includeSuperseded: input.includeSuperseded,
    limit: ARCHIVE_LIMITS.BATCH_MAX_FILES,
  });

  if (rawCandidates.length === 0) {
    const remaining = await resolveRemainingCounts({
      tenantId,
      backupTargetDestinationId,
      targetInterviewIds,
      input,
    });
    return ok({
      batchId: '',
      archivedCount: 0,
      deletedCount: 0,
      freedBytes: 0,
      partsSent: 0,
      missingFromStorageCount: 0,
      remainingFiles: remaining.remainingFiles,
      remainingBytes: remaining.remainingBytes,
    });
  }

  const selected = selectBoundedBatch(rawCandidates);
  const transports = enabledDestinations.map((d) => ({
    name: d.name,
    transport: deps.createTransport(d.config),
  }));
  const maxPartBytes = Math.min(...transports.map((t) => t.transport.maxPartBytes));

  const totalRawBytes = selected.reduce((sum, item) => sum + item.audioSizeBytes, 0);
  const db = getDb();

  const [batchRow] = await db
    .insert(archiveBatches)
    .values({
      tenantId,
      interviewId: targetInterviewIds?.length === 1 ? targetInterviewIds[0] : null,
      destinationIds: enabledDestinations.map((d) => d.id),
      status: 'sending',
      fileCount: selected.length,
      totalAudioBytes: totalRawBytes,
      createdBy: null,
      createdByClerkUserId: adminUserId,
    })
    .returning();

  if (!batchRow) {
    return err(appError(ERROR_CODES.INTERNAL_ERROR, 'Failed to initialize archive batch.', 500));
  }

  const questionMetaMap = buildQuestionOrdinalMap(selected);

  try {
    const { downloaded, missingIds } = await downloadCandidatesConcurrently(
      selected,
      questionMetaMap,
      deps.downloadAudio,
    );

    const loadSessions = deps.loadSessionsForExport ?? defaultLoadSessionsForExport;
    const listSelfies = deps.listSelfieSources ?? listSelfieSourcesForSessionIds;
    const downloadSelfie = deps.downloadSelfie ?? DEFAULT_ARCHIVE_DEPS.downloadSelfie!;
    const batchSessionIds = [...new Set(downloaded.map((d) => d.candidate.sessionId))];
    const [batchSessions, selfieSources] = await Promise.all([
      loadSessions(batchSessionIds, input.includeSuperseded, tenantId),
      listSelfies(batchSessionIds, tenantId),
    ]);
    const sessionsById = new Map(batchSessions.map((s) => [s.sessionId, s]));
    const selfiesBySessionId = await downloadSessionSelfiesConcurrently(
      selfieSources,
      sessionsById,
      downloadSelfie,
    );

    const builtPayloads = await buildArchiveZipPayloads({
      batchId: batchRow.id,
      downloaded,
      sessionsById,
      selfiesBySessionId,
      maxPartBytes,
      deleteAfterSend: input.deleteAfterSend,
    });

    await Promise.all(
      transports.map(async (dest) => {
        for (const part of builtPayloads) {
          await dest.transport.sendZipPart(part);
        }
      }),
    );

    await db
      .update(archiveBatches)
      .set({
        status: 'sent',
        zipPartCount: builtPayloads.length,
        fileCount: downloaded.length,
        totalAudioBytes: downloaded.reduce((s, d) => s + d.sizeBytes, 0),
      })
      .where(eq(archiveBatches.id, batchRow.id));

    const presentStorageItems: StorageObjectRef[] = downloaded.map((d) => ({
      provider: d.candidate.audioStorageProvider,
      kind: 'audio',
      key: d.candidate.audioPath,
    }));
    if (input.deleteAfterSend && presentStorageItems.length > 0) {
      await deps.removeObjects(presentStorageItems);
    }

    const allAnswerIds = selected.map((s) => s.answerId);
    const freedBytes = downloaded.reduce((sum, d) => sum + d.sizeBytes, 0);
    const clearAudioPath = input.deleteAfterSend;

    await markAnswersAudioArchivedTx({
      batchId: batchRow.id,
      answerIds: allAnswerIds,
      backupDestinationIds: enabledDestinations.map((d) => d.id),
      clearAudioPath,
      sessionEventsToLog: groupSessionEvents(
        selected.map((s) => ({
          sessionId: s.sessionId,
          audioSizeBytes: s.audioSizeBytes,
        })),
      ),
    });

    await db
      .update(archiveBatches)
      .set({
        status: 'completed',
        deletedFromStorage: clearAudioPath,
        completedAt: new Date(),
      })
      .where(eq(archiveBatches.id, batchRow.id));

    const remaining = await resolveRemainingCounts({
      tenantId,
      backupTargetDestinationId,
      targetInterviewIds,
      input,
    });
    serverLogger.info('Audio archive batch completed', {
      batchId: batchRow.id,
      archivedCount: downloaded.length,
      deletedFromStorage: clearAudioPath,
      partsSent: builtPayloads.length,
    });

    return ok({
      batchId: batchRow.id,
      archivedCount: downloaded.length,
      deletedCount: clearAudioPath ? downloaded.length : 0,
      freedBytes: clearAudioPath ? freedBytes : 0,
      partsSent: builtPayloads.length,
      missingFromStorageCount: missingIds.length,
      remainingFiles: remaining.remainingFiles,
      remainingBytes: remaining.remainingBytes,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Archive batch failed.';
    await db
      .update(archiveBatches)
      .set({
        status: 'failed',
        errorMessage: message.slice(0, 500),
        completedAt: new Date(),
      })
      .where(eq(archiveBatches.id, batchRow.id));

    serverLogger.error('Audio archive batch failed (storage kept intact)', {
      batchId: batchRow.id,
      error: message,
    });

    return err(appError(ERROR_CODES.ARCHIVE_DELIVERY_FAILED, message, 502));
  }
}
