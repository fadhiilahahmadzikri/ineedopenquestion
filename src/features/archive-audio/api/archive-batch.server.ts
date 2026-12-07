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
  listAllReferencedAudioPaths,
  listAnswersForSessionIds,
  listPurgeableArchivedAudio,
  listUnarchivedAudioCandidates,
  markAnswersAudioArchivedTx,
} from '@/entities/answer/server';
import { listInterviewsForAdmin, type AdminInterviewSummary } from '@/entities/interview/server';
import {
  buildAudioArchiveFilePath,
  hydrateExportSessions,
  listExportableSessionsByIds,
  listLiveProtectedSessionIdsBestEffort,
  resolveProtectedLiveSessionIds,
  type ExportSessionRecord,
} from '@/entities/session/server';
import {
  ARCHIVE_LIMITS,
  AUDIO_BUCKET_NAME,
  AUDIO_ORPHAN_MANUAL_MIN_AGE_MS,
} from '@/shared/config';
import { archiveBatches, getDb } from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { err, ok, type Result } from '@/shared/lib/result';
import {
  downloadBucketObject,
  listOrphanBucketObjects,
  removeBucketObjects,
} from '@/shared/lib/supabase-server';
import type {
  ArchiveBatchRunResult,
  ArchiveBatchSummary,
  ArchiveDestinationConfig,
  MaskedDestination,
} from '../model/types';
import {
  buildArchiveZipPayloads,
  buildQuestionOrdinalMap,
  type DownloadedCandidate,
} from './archive-batch-zip.server';
import type { RunArchiveBatchInput } from './contracts';
import {
  listAllInterviewDestinationLinks,
  listDecryptedDestinationsByIds,
  listMaskedDestinations,
  type InterviewDestinationLink,
} from './destinations.server';
import { createArchiveTransport } from './transports/transport-factory';
import type { ArchiveTransport } from './transports/transport.interface';

export interface ArchiveBatchDeps {
  downloadAudio: (path: string) => Promise<Uint8Array | null>;
  removeAudio: (paths: string[]) => Promise<void>;
  createTransport: (config: ArchiveDestinationConfig) => ArchiveTransport;
  loadSessionsForExport?: (
    sessionIds: string[],
    includeHistory: boolean,
  ) => Promise<ExportSessionRecord[]>;
}

async function defaultLoadSessionsForExport(
  sessionIds: string[],
  includeHistory: boolean,
): Promise<ExportSessionRecord[]> {
  const [sessionRows, answersBySession] = await Promise.all([
    listExportableSessionsByIds(sessionIds),
    listAnswersForSessionIds(sessionIds, includeHistory),
  ]);
  return hydrateExportSessions(sessionRows, answersBySession);
}

const DEFAULT_ARCHIVE_DEPS: ArchiveBatchDeps = {
  downloadAudio: (objectPath) => downloadBucketObject(AUDIO_BUCKET_NAME, objectPath),
  removeAudio: (paths) => removeBucketObjects(AUDIO_BUCKET_NAME, paths),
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

function groupSessionEvents(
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

export async function listArchiveBatches(limit = 30): Promise<ArchiveBatchSummary[]> {
  const db = getDb();
  const rows = await db
    .select()
    .from(archiveBatches)
    .orderBy(desc(archiveBatches.createdAt))
    .limit(limit);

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

export async function getArchiveOverviewUseCase(): Promise<{
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
  destinations: MaskedDestination[];
  batches: ArchiveBatchSummary[];
  interviews: AdminInterviewSummary[];
  interviewLinks: InterviewDestinationLink[];
  pendingCounts: Record<string, { files: number; bytes: number }>;
}> {
  const protectedIdsPromise = listLiveProtectedSessionIdsBestEffort();
  const [stats, dbStats, destinations, batches, interviews, interviewLinks] = await Promise.all([
    protectedIdsPromise.then((ids) => getAudioStorageStats(undefined, ids)),
    protectedIdsPromise.then((ids) => getSupabaseDatabaseQuotaStats(ids)),
    listMaskedDestinations(),
    listArchiveBatches(),
    listInterviewsForAdmin(),
    listAllInterviewDestinationLinks(),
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
  );

  return { stats, dbStats, destinations, batches, interviews, interviewLinks, pendingCounts };
}

function resolveTargetInterviewIds(input: RunArchiveBatchInput): string[] | undefined {
  if (input.interviewIds && input.interviewIds.length > 0) {
    return [...new Set(input.interviewIds)];
  }
  return input.interviewId ? [input.interviewId] : undefined;
}

async function downloadCandidatesConcurrently(
  selected: UnarchivedAudioCandidate[],
  questionMetaMap: Map<string, { number: number; prompt: string }>,
  downloadAudio: (path: string) => Promise<Uint8Array | null>,
): Promise<{ downloaded: DownloadedCandidate[]; missingIds: string[] }> {
  const downloadedSlots: Array<DownloadedCandidate | null> = new Array(selected.length).fill(null);
  const missingIds: string[] = [];
  let cursor = 0;

  async function runWorker() {
    while (cursor < selected.length) {
      const idx = cursor;
      cursor += 1;
      const candidate = selected[idx];
      if (!candidate) continue;

      const bytes = await downloadAudio(candidate.audioPath);
      if (!bytes || bytes.length === 0) {
        missingIds.push(candidate.answerId);
        continue;
      }

      const metaKey = `${candidate.interviewId}:${candidate.questionId}`;
      const qMeta = questionMetaMap.get(metaKey);
      downloadedSlots[idx] = {
        candidate,
        bytes,
        sizeBytes: bytes.length,
        archiveFilePath: buildAudioArchiveFilePath({
          interviewSlug: candidate.interviewSlug,
          sessionId: candidate.sessionId,
          questionNumber: qMeta?.number ?? 1,
          questionId: candidate.questionId,
          answerId: candidate.answerId,
          audioMime: candidate.audioMime,
        }),
        questionPrompt: qMeta?.prompt ?? candidate.questionId,
      };
    }
  }

  const workerCount = Math.min(ARCHIVE_LIMITS.AUDIO_DOWNLOAD_CONCURRENCY, selected.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

  return {
    downloaded: downloadedSlots.filter((item): item is DownloadedCandidate => item !== null),
    missingIds,
  };
}

async function resolveRemainingCounts(options: {
  backupTargetDestinationId?: string;
  targetInterviewIds?: string[];
  input: RunArchiveBatchInput;
}): Promise<{ remainingFiles: number; remainingBytes: number }> {
  if (options.backupTargetDestinationId) {
    const counts = await countPendingBackupForDestinations([
      {
        id: options.backupTargetDestinationId,
        linkedInterviewIds: options.targetInterviewIds ?? [],
      },
    ]);
    const entry = counts[options.backupTargetDestinationId];
    return {
      remainingFiles: entry?.files ?? 0,
      remainingBytes: entry?.bytes ?? 0,
    };
  }

  return countRemainingForInput(
    await getAudioStorageStats(options.targetInterviewIds),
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

  const destRows = await listDecryptedDestinationsByIds(input.destinationIds);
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
    interviewIds: targetInterviewIds,
    backupTargetDestinationId,
    includeAbandoned: input.includeAbandoned,
    includeInProgress: input.includeInProgress,
    includeSuperseded: input.includeSuperseded,
    limit: ARCHIVE_LIMITS.BATCH_MAX_FILES,
  });

  if (rawCandidates.length === 0) {
    const remaining = await resolveRemainingCounts({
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
      interviewId: targetInterviewIds?.length === 1 ? targetInterviewIds[0] : null,
      destinationIds: enabledDestinations.map((d) => d.id),
      status: 'sending',
      fileCount: selected.length,
      totalAudioBytes: totalRawBytes,
      createdBy: adminUserId,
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
    const batchSessionIds = [...new Set(downloaded.map((d) => d.candidate.sessionId))];
    const batchSessions = await loadSessions(batchSessionIds, input.includeSuperseded);
    const sessionsById = new Map(batchSessions.map((s) => [s.sessionId, s]));

    const builtPayloads = await buildArchiveZipPayloads({
      batchId: batchRow.id,
      downloaded,
      sessionsById,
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

    const presentStoragePaths = downloaded.map((d) => d.candidate.audioPath);
    if (input.deleteAfterSend && presentStoragePaths.length > 0) {
      await deps.removeAudio(presentStoragePaths);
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

export interface PurgeStorageDeps {
  removeAudio: (paths: string[]) => Promise<void>;
  resolveProtectedSessions?: () => Promise<Result<string[], AppError>>;
  listOrphans?: (options: {
    referencedPaths: Set<string>;
    excludeSessionIds: Set<string>;
  }) => Promise<string[]>;
}

export interface PurgeArchivedStorageResult {
  deletedCount: number;
  deletedOrphanCount: number;
  protectedActiveSessionsCount: number;
  stats: AudioStorageStats;
}

export async function purgeAlreadyArchivedStorageUseCase(
  deps: PurgeStorageDeps = DEFAULT_ARCHIVE_DEPS,
): Promise<Result<PurgeArchivedStorageResult, AppError>> {
  const resolveProtected = deps.resolveProtectedSessions ?? resolveProtectedLiveSessionIds;
  const protectedRes = await resolveProtected();
  if (!protectedRes.ok) {
    return protectedRes;
  }

  const protectedSessionIds = protectedRes.value;
  const candidates = await listPurgeableArchivedAudio({
    limit: 500,
    protectedSessionIds,
  });

  if (candidates.length > 0) {
    await deps.removeAudio(candidates.map((c) => c.audioPath));
    await markAnswersAudioArchivedTx({
      batchId: null,
      answerIds: candidates.map((c) => c.answerId),
      clearAudioPath: true,
      sessionEventsToLog: groupSessionEvents(
        candidates.map((c) => ({ sessionId: c.sessionId, audioSizeBytes: 0 })),
      ),
    });
  }

  const referencedPaths = await listAllReferencedAudioPaths();
  const findOrphans =
    deps.listOrphans ??
    ((opts: { referencedPaths: Set<string>; excludeSessionIds: Set<string> }) =>
      listOrphanBucketObjects({
        bucket: AUDIO_BUCKET_NAME,
        referencedPaths: opts.referencedPaths,
        minAgeMs: AUDIO_ORPHAN_MANUAL_MIN_AGE_MS,
        excludeSessionIds: opts.excludeSessionIds,
      }));

  const orphanPaths = await findOrphans({
    referencedPaths,
    excludeSessionIds: new Set(protectedSessionIds),
  });
  if (orphanPaths.length > 0) {
    await deps.removeAudio(orphanPaths);
  }

  return ok({
    deletedCount: candidates.length + orphanPaths.length,
    deletedOrphanCount: orphanPaths.length,
    protectedActiveSessionsCount: protectedSessionIds.length,
    stats: await getAudioStorageStats(undefined, protectedSessionIds),
  });
}
