import 'server-only';
import { desc, eq } from 'drizzle-orm';
import type { AudioStorageStats, UnarchivedAudioCandidate } from '@/entities/answer';
import {
  getAudioStorageStats,
  listPurgeableArchivedAudio,
  listUnarchivedAudioCandidates,
  markAnswersAudioArchivedTx,
} from '@/entities/answer/server';
import { interviewSchema } from '@/entities/interview';
import { listInterviewsForAdmin, type AdminInterviewSummary } from '@/entities/interview/server';
import { ARCHIVE_LIMITS, AUDIO_BUCKET_NAME } from '@/shared/config';
import { archiveBatches, getDb } from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { err, ok, type Result } from '@/shared/lib/result';
import { downloadBucketObject, removeBucketObjects } from '@/shared/lib/supabase-server';
import { formatBytes } from '@/shared/lib/utils';
import { extensionForMime } from '@/shared/lib/voice';
import {
  buildArchiveManifestCsv,
  buildZipArchive,
  chunkArchiveItems,
  type ArchiveManifestItem,
  type ZipEntryInput,
} from '../lib/zip';
import type {
  ArchiveBatchRunResult,
  ArchiveBatchSummary,
  ArchiveDestinationConfig,
  MaskedDestination,
} from '../model/types';
import type { RunArchiveBatchInput } from './contracts';
import {
  listAllInterviewDestinationLinks,
  listDecryptedDestinationsByIds,
  listMaskedDestinations,
  type InterviewDestinationLink,
} from './destinations.server';
import { createArchiveTransport } from './transports/transport-factory';
import type { ArchiveTransport, ZipPartPayload } from './transports/transport.interface';

export interface ArchiveBatchDeps {
  downloadAudio: (path: string) => Promise<Uint8Array | null>;
  removeAudio: (paths: string[]) => Promise<void>;
  createTransport: (config: ArchiveDestinationConfig) => ArchiveTransport;
}

const DEFAULT_ARCHIVE_DEPS: ArchiveBatchDeps = {
  downloadAudio: (objectPath) => downloadBucketObject(AUDIO_BUCKET_NAME, objectPath),
  removeAudio: (paths) => removeBucketObjects(AUDIO_BUCKET_NAME, paths),
  createTransport: createArchiveTransport,
};

interface DownloadedCandidate {
  candidate: UnarchivedAudioCandidate;
  bytes: Uint8Array;
  sizeBytes: number;
  archiveFilePath: string;
  questionPrompt: string;
}

function buildQuestionPromptMap(candidates: UnarchivedAudioCandidate[]): Map<string, string> {
  const promptMap = new Map<string, string>();
  const parsedSlugs = new Set<string>();

  for (const c of candidates) {
    const verKey = `${c.interviewId}:${c.interviewVersion}`;
    if (parsedSlugs.has(verKey)) continue;
    parsedSlugs.add(verKey);

    const parsed = interviewSchema.safeParse(c.definition);
    if (!parsed.success) continue;
    for (const q of parsed.data.questions) {
      if (q.type !== 'end') {
        promptMap.set(`${verKey}:${q.id}`, q.prompt);
      }
    }
  }
  return promptMap;
}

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
  destinations: MaskedDestination[];
  batches: ArchiveBatchSummary[];
  interviews: AdminInterviewSummary[];
  interviewLinks: InterviewDestinationLink[];
}> {
  const [stats, destinations, batches, interviews, interviewLinks] = await Promise.all([
    getAudioStorageStats(),
    listMaskedDestinations(),
    listArchiveBatches(),
    listInterviewsForAdmin(),
    listAllInterviewDestinationLinks(),
  ]);

  return { stats, destinations, batches, interviews, interviewLinks };
}

export async function runAudioArchiveBatchUseCase(
  adminUserId: string,
  input: RunArchiveBatchInput,
  deps: ArchiveBatchDeps = DEFAULT_ARCHIVE_DEPS,
): Promise<Result<ArchiveBatchRunResult, AppError>> {
  const destRows = await listDecryptedDestinationsByIds(input.destinationIds);
  const enabledDestinations = destRows.filter((d) => d.isEnabled);
  if (enabledDestinations.length === 0) {
    return err(
      appError(ERROR_CODES.VALIDATION_ERROR, 'At least one enabled destination is required.', 400),
    );
  }

  const rawCandidates = await listUnarchivedAudioCandidates({
    interviewId: input.interviewId,
    includeAbandoned: input.includeAbandoned,
    includeSuperseded: input.includeSuperseded,
    limit: ARCHIVE_LIMITS.BATCH_MAX_FILES,
  });

  if (rawCandidates.length === 0) {
    const remaining = await getAudioStorageStats(input.interviewId);
    return ok({
      batchId: '',
      archivedCount: 0,
      deletedCount: 0,
      freedBytes: 0,
      partsSent: 0,
      missingFromStorageCount: 0,
      remainingFiles: remaining.unarchivedCompletedCount + remaining.unarchivedAbandonedCount,
      remainingBytes: remaining.unarchivedCompletedBytes + remaining.unarchivedAbandonedBytes,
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
      interviewId: input.interviewId ?? null,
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

  const promptMap = buildQuestionPromptMap(selected);
  const downloaded: DownloadedCandidate[] = [];
  const missingIds: string[] = [];

  try {
    for (const candidate of selected) {
      const bytes = await deps.downloadAudio(candidate.audioPath);
      if (!bytes || bytes.length === 0) {
        missingIds.push(candidate.answerId);
        continue;
      }

      const ext = extensionForMime(candidate.audioMime);
      const verKey = `${candidate.interviewId}:${candidate.interviewVersion}:${candidate.questionId}`;
      downloaded.push({
        candidate,
        bytes,
        sizeBytes: bytes.length,
        archiveFilePath: `audio/${candidate.interviewSlug}/${candidate.sessionId}/${candidate.questionId}__${candidate.answerId.slice(0, 8)}.${ext}`,
        questionPrompt: promptMap.get(verKey) ?? candidate.questionId,
      });
    }

    const parts = chunkArchiveItems(downloaded, maxPartBytes);
    const builtPayloads: ZipPartPayload[] = parts.map((group, idx) => {
      const partNumber = idx + 1;
      const totalParts = parts.length;
      const manifestItems: ArchiveManifestItem[] = group.map((g) => ({
        answerId: g.candidate.answerId,
        sessionId: g.candidate.sessionId,
        sessionStatus: g.candidate.sessionStatus,
        interviewSlug: g.candidate.interviewSlug,
        interviewVersion: g.candidate.interviewVersion,
        questionId: g.candidate.questionId,
        questionPrompt: g.questionPrompt,
        inputMethod: g.candidate.inputMethod,
        polarity: g.candidate.polarity,
        transcript: g.candidate.transcript,
        transcriptSource: g.candidate.transcriptSource,
        audioMime: g.candidate.audioMime,
        audioDurationMs: g.candidate.audioDurationMs,
        audioSizeBytes: g.sizeBytes,
        supersededAt: g.candidate.supersededAt,
        createdAt: g.candidate.createdAt,
        archiveFilePath: g.archiveFilePath,
      }));

      const metadataJson = {
        batchId: batchRow.id,
        partIndex: partNumber,
        totalParts,
        exportedAt: new Date().toISOString(),
        fileCount: manifestItems.length,
        items: manifestItems,
      };

      const entries: ZipEntryInput[] = [
        {
          name: 'manifest.json',
          data: new TextEncoder().encode(JSON.stringify(metadataJson, null, 2)),
          compress: true,
        },
        {
          name: 'transcripts.csv',
          data: new TextEncoder().encode(buildArchiveManifestCsv(manifestItems)),
          compress: true,
        },
        ...group.map((g) => ({
          name: g.archiveFilePath,
          data: g.bytes,
          compress: false,
          mtime: new Date(g.candidate.createdAt),
        })),
      ];

      const zipBytes = buildZipArchive(entries);
      const rawBytesInPart = group.reduce((s, g) => s + g.sizeBytes, 0);
      const slugs = [...new Set(group.map((g) => g.candidate.interviewSlug))].join(', ');
      const filename = `open-question-archive-${batchRow.id.slice(0, 8)}-part-${String(partNumber).padStart(2, '0')}-of-${String(totalParts).padStart(2, '0')}.zip`;

      const summaryText = [
        `Archive Batch \`${batchRow.id.slice(0, 8)}\` (${partNumber}/${totalParts})`,
        `Interview: ${slugs} | Audio: ${group.length} file (${formatBytes(rawBytesInPart)}) | ZIP: ${formatBytes(zipBytes.length)}`,
        input.deleteAfterSend
          ? 'Storage cleanup: audio source files will be removed after delivery.'
          : 'Backup mode: audio files retained in Supabase Storage.',
      ].join('\n');

      return {
        filename,
        zipBytes,
        partIndex: partNumber,
        totalParts,
        fileCount: group.length,
        rawAudioBytes: rawBytesInPart,
        summaryText,
        metadataJson,
      };
    });

    for (const part of builtPayloads) {
      for (const dest of transports) {
        await dest.transport.sendZipPart(part);
      }
    }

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

    const remaining = await getAudioStorageStats(input.interviewId);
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
      remainingFiles: remaining.unarchivedCompletedCount + remaining.unarchivedAbandonedCount,
      remainingBytes: remaining.unarchivedCompletedBytes + remaining.unarchivedAbandonedBytes,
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

export async function purgeAlreadyArchivedStorageUseCase(
  deps: Pick<ArchiveBatchDeps, 'removeAudio'> = DEFAULT_ARCHIVE_DEPS,
): Promise<{ deletedCount: number; stats: AudioStorageStats }> {
  const candidates = await listPurgeableArchivedAudio(500);
  if (candidates.length === 0) {
    return { deletedCount: 0, stats: await getAudioStorageStats() };
  }

  await deps.removeAudio(candidates.map((c) => c.audioPath));
  await markAnswersAudioArchivedTx({
    batchId: null,
    answerIds: candidates.map((c) => c.answerId),
    clearAudioPath: true,
    sessionEventsToLog: groupSessionEvents(
      candidates.map((c) => ({ sessionId: c.sessionId, audioSizeBytes: 0 })),
    ),
  });

  return {
    deletedCount: candidates.length,
    stats: await getAudioStorageStats(),
  };
}
