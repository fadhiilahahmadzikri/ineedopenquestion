import 'server-only';
import { eq } from 'drizzle-orm';
import type { UnarchivedAudioCandidate } from '@/entities/answer';
import {
  listAnswersForSessionIds,
  listUnarchivedAudioCandidates,
  markAnswersAudioArchivedTx,
} from '@/entities/answer/server';
import {
  hydrateExportSessions,
  listExportableSessionsByIds,
  listSelfieSourcesForSessionIds,
  type ExportSessionRecord,
  type SessionSelfieSource,
} from '@/entities/session/server';
import {
  ARCHIVE_LIMITS,
  type ArchiveBatchMilestone,
  type ArchiveStageKey,
} from '@/shared/config';
import { archiveBatches, getDb } from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { err, ok, type Result } from '@/shared/lib/result';
import { formatBytes } from '@/shared/lib/utils';
import type { StorageProviderId } from '@/shared/api';
import {
  getStorageDriverById,
  removeObjectsAcrossProviders,
  type StorageObjectRef,
} from '@/shared/api/server';
import type { ArchiveBatchRunResult, ArchiveBatchSummary, ArchiveDestinationConfig } from '../model/types';
import {
  buildArchiveZipPayloads,
  buildQuestionOrdinalMap,
  downloadCandidatesConcurrently,
  downloadSessionSelfiesConcurrently,
} from './archive-batch-zip.server';
import {
  completeAllMilestones,
  failMilestonesAtStage,
  persistArchiveBatchStage,
  startMilestoneStage,
  toBatchSummary,
  type ArchiveBatchDbRow,
} from './archive-batch-milestones.server';
import { resolveRemainingCounts, resolveTargetInterviewIds } from './archive-batch-overview.server';
import type { RunArchiveBatchInput } from './contracts';
import { listDecryptedDestinationsByIds, type DecryptedDestination } from './destinations.server';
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

export interface PreparedArchiveBatch {
  tenantId: string;
  batchRow: ArchiveBatchDbRow;
  selected: UnarchivedAudioCandidate[];
  totalRawBytes: number;
  initialMilestones: ArchiveBatchMilestone[];
  enabledDestinations: DecryptedDestination[];
  transports: Array<{ name: string; transport: ArchiveTransport }>;
  maxPartBytes: number;
  targetInterviewIds: string[] | undefined;
  backupTargetDestinationId: string | undefined;
  input: RunArchiveBatchInput;
  deps: ArchiveBatchDeps;
  batchStartedAtMs: number;
}

export interface PrepareArchiveBatchResult {
  batch: ArchiveBatchSummary | null;
  initialRunResult: ArchiveBatchRunResult;
  prepared: PreparedArchiveBatch | null;
}

export async function prepareArchiveBatchRunUseCase(
  tenantId: string,
  adminUserId: string,
  input: RunArchiveBatchInput,
  deps: ArchiveBatchDeps = DEFAULT_ARCHIVE_DEPS,
): Promise<Result<PrepareArchiveBatchResult, AppError>> {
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
      batch: null,
      prepared: null,
      initialRunResult: {
        batchId: '',
        archivedCount: 0,
        deletedCount: 0,
        freedBytes: 0,
        partsSent: 0,
        missingFromStorageCount: 0,
        remainingFiles: remaining.remainingFiles,
        remainingBytes: remaining.remainingBytes,
      },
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
  const batchStartedAtMs = Date.now();
  const initialMilestones: ArchiveBatchMilestone[] = startMilestoneStage(
    [],
    'selecting_candidates',
    `${selected.length} berkas dipilih (${formatBytes(totalRawBytes)})`,
  );

  const [batchRow] = await db
    .insert(archiveBatches)
    .values({
      tenantId,
      interviewId: targetInterviewIds?.length === 1 ? targetInterviewIds[0] : null,
      destinationIds: enabledDestinations.map((d) => d.id),
      status: 'sending',
      fileCount: selected.length,
      totalAudioBytes: totalRawBytes,
      currentStage: 'selecting_candidates',
      milestones: initialMilestones,
      createdBy: null,
      createdByClerkUserId: adminUserId,
    })
    .returning();

  if (!batchRow) {
    return err(appError(ERROR_CODES.INTERNAL_ERROR, 'Failed to initialize archive batch.', 500));
  }

  const typedRow = batchRow as ArchiveBatchDbRow;
  const remainingCount = Math.max(0, rawCandidates.length - selected.length);
  return ok({
    batch: toBatchSummary(typedRow),
    initialRunResult: {
      batchId: typedRow.id,
      archivedCount: 0,
      deletedCount: 0,
      freedBytes: 0,
      partsSent: 0,
      missingFromStorageCount: 0,
      remainingFiles: remainingCount,
      remainingBytes: 0,
    },
    prepared: {
      tenantId,
      batchRow: typedRow,
      selected,
      totalRawBytes,
      initialMilestones,
      enabledDestinations,
      transports,
      maxPartBytes,
      targetInterviewIds,
      backupTargetDestinationId,
      input,
      deps,
      batchStartedAtMs,
    },
  });
}

export async function executePreparedArchiveBatch(
  prepared: PreparedArchiveBatch,
): Promise<Result<ArchiveBatchRunResult, AppError>> {
  const {
    tenantId,
    batchRow,
    selected,
    totalRawBytes,
    enabledDestinations,
    transports,
    maxPartBytes,
    targetInterviewIds,
    backupTargetDestinationId,
    input,
    deps,
    batchStartedAtMs,
  } = prepared;
  const db = getDb();
  let activeStage: ArchiveStageKey = 'selecting_candidates';
  let milestones = prepared.initialMilestones;

  const questionMetaMap = buildQuestionOrdinalMap(selected);

  try {
    activeStage = 'downloading_media';
    milestones = await persistArchiveBatchStage({
      batchId: batchRow.id,
      milestones,
      stage: activeStage,
      detail: `Mengunduh ${selected.length} rekaman (${formatBytes(totalRawBytes)})`,
    });

    const { downloaded, missingIds, deferredIds } = await downloadCandidatesConcurrently(
      selected,
      questionMetaMap,
      deps.downloadAudio,
      { deadlineMs: batchStartedAtMs + ARCHIVE_LIMITS.SOFT_DEADLINE_MS },
    );
    const deferredSet = new Set(deferredIds);
    const processedCandidates =
      deferredSet.size > 0 ? selected.filter((s) => !deferredSet.has(s.answerId)) : selected;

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

    activeStage = 'building_zip';
    milestones = await persistArchiveBatchStage({
      batchId: batchRow.id,
      milestones,
      stage: activeStage,
      detail: `${downloaded.length} audio, ${selfiesBySessionId.size} swafoto${
        deferredIds.length > 0 ? `, ${deferredIds.length} ditunda ke paket berikutnya` : ''
      }`,
    });

    const builtPayloads = await buildArchiveZipPayloads({
      batchId: batchRow.id,
      downloaded,
      sessionsById,
      selfiesBySessionId,
      maxPartBytes,
      deleteAfterSend: input.deleteAfterSend,
    });

    activeStage = 'uploading_destinations';
    milestones = await persistArchiveBatchStage({
      batchId: batchRow.id,
      milestones,
      stage: activeStage,
      detail: `Mengirim ${builtPayloads.length} bagian ZIP ke ${enabledDestinations.length} tujuan`,
    });

    await Promise.all(
      transports.map(async (dest) => {
        for (const part of builtPayloads) {
          await dest.transport.sendZipPart(part);
        }
      }),
    );

    const downloadedBytesTotal = downloaded.reduce((s, d) => s + d.sizeBytes, 0);
    const presentStorageItems: StorageObjectRef[] = downloaded.map((d) => ({
      provider: d.candidate.audioStorageProvider,
      kind: 'audio',
      key: d.candidate.audioPath,
    }));

    if (input.deleteAfterSend && presentStorageItems.length > 0) {
      activeStage = 'cleaning_storage';
      milestones = await persistArchiveBatchStage({
        batchId: batchRow.id,
        milestones,
        stage: activeStage,
        detail: `Membersihkan ${presentStorageItems.length} berkas audio dari storage`,
        extra: {
          status: 'sent',
          zipPartCount: builtPayloads.length,
          fileCount: downloaded.length,
          totalAudioBytes: downloadedBytesTotal,
        },
      });
      await deps.removeObjects(presentStorageItems);
    }

    activeStage = 'recording_receipts';
    milestones = await persistArchiveBatchStage({
      batchId: batchRow.id,
      milestones,
      stage: activeStage,
      detail: `Mencatat ${processedCandidates.length} status arsip ke database`,
      extra: {
        status: 'sent',
        zipPartCount: builtPayloads.length,
        fileCount: downloaded.length,
        totalAudioBytes: downloadedBytesTotal,
      },
    });

    const allAnswerIds = processedCandidates.map((s) => s.answerId);
    const clearAudioPath = input.deleteAfterSend;

    await markAnswersAudioArchivedTx({
      batchId: batchRow.id,
      answerIds: allAnswerIds,
      backupDestinationIds: enabledDestinations.map((d) => d.id),
      clearAudioPath,
      sessionEventsToLog: groupSessionEvents(
        processedCandidates.map((s) => ({
          sessionId: s.sessionId,
          audioSizeBytes: s.audioSizeBytes,
        })),
      ),
    });

    milestones = completeAllMilestones(
      milestones,
      `${downloaded.length} file selesai diproses`,
    );

    await db
      .update(archiveBatches)
      .set({
        status: 'completed',
        currentStage: 'completed',
        milestones,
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
      freedBytes: clearAudioPath ? downloadedBytesTotal : 0,
      partsSent: builtPayloads.length,
      missingFromStorageCount: missingIds.length,
      remainingFiles: remaining.remainingFiles,
      remainingBytes: remaining.remainingBytes,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Archive batch failed.';
    const failedMilestones = failMilestonesAtStage(milestones, activeStage, message);
    await db
      .update(archiveBatches)
      .set({
        status: 'failed',
        currentStage: activeStage,
        milestones: failedMilestones,
        errorMessage: message.slice(0, 500),
        completedAt: new Date(),
      })
      .where(eq(archiveBatches.id, batchRow.id));

    serverLogger.error('Audio archive batch failed (storage kept intact)', {
      batchId: batchRow.id,
      failedStage: activeStage,
      error: message,
    });

    return err(appError(ERROR_CODES.ARCHIVE_DELIVERY_FAILED, message, 502));
  }
}

export async function runAudioArchiveBatchUseCase(
  tenantId: string,
  adminUserId: string,
  input: RunArchiveBatchInput,
  deps: ArchiveBatchDeps = DEFAULT_ARCHIVE_DEPS,
): Promise<Result<ArchiveBatchRunResult, AppError>> {
  const prepRes = await prepareArchiveBatchRunUseCase(tenantId, adminUserId, input, deps);
  if (!prepRes.ok) return prepRes;
  if (!prepRes.value.prepared) {
    return ok(prepRes.value.initialRunResult);
  }
  return executePreparedArchiveBatch(prepRes.value.prepared);
}
