import 'server-only';
import type { UnarchivedAudioCandidate } from '@/entities/answer';
import { interviewSchema } from '@/entities/interview';
import {
  buildAudioArchiveFilePath,
  buildExportExcelBytes,
  buildSelfieArchiveFilePath,
  buildStructuredExportJson,
  buildStructuredExportSql,
  type ExportSessionRecord,
  type SessionSelfieSource,
} from '@/entities/session/server';
import type { StorageProviderId } from '@/shared/api';
import { ARCHIVE_LIMITS, EXPORT_CONFIG } from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import {
  buildZipArchive,
  chunkArchiveItems,
  type ArchiveManifestItem,
  type ZipEntryInput,
} from '../lib/zip';
import type { ZipPartPayload } from './transports/transport.interface';

export interface DownloadedCandidate {
  candidate: UnarchivedAudioCandidate;
  bytes: Uint8Array;
  sizeBytes: number;
  archiveFilePath: string;
  questionPrompt: string;
}

export interface DownloadedSelfie {
  sessionId: string;
  archiveFilePath: string;
  bytes: Uint8Array;
  capturedAt: string | null;
}

/**
 * Downloads candidate audio objects concurrently with bounded worker parallelism.
 */
export async function downloadCandidatesConcurrently(
  selected: UnarchivedAudioCandidate[],
  questionMetaMap: Map<string, { number: number; prompt: string }>,
  downloadAudio: (path: string, provider: StorageProviderId) => Promise<Uint8Array | null>,
  options?: { deadlineMs?: number },
): Promise<{ downloaded: DownloadedCandidate[]; missingIds: string[]; deferredIds: string[] }> {
  const downloadedSlots: Array<DownloadedCandidate | null> = new Array(selected.length).fill(null);
  const missingIds: string[] = [];
  const attemptedIndices = new Set<number>();
  let downloadedCount = 0;
  let cursor = 0;

  async function runWorker() {
    while (cursor < selected.length) {
      if (downloadedCount > 0 && options?.deadlineMs !== undefined && Date.now() >= options.deadlineMs) {
        break;
      }
      const idx = cursor;
      cursor += 1;
      attemptedIndices.add(idx);
      const candidate = selected[idx];
      if (!candidate) continue;

      const bytes = await downloadAudio(candidate.audioPath, candidate.audioStorageProvider);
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
      downloadedCount += 1;
    }
  }

  const workerCount = Math.min(ARCHIVE_LIMITS.AUDIO_DOWNLOAD_CONCURRENCY, selected.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));

  return {
    downloaded: downloadedSlots.filter((item): item is DownloadedCandidate => item !== null),
    missingIds,
    deferredIds: selected
      .filter((_, index) => !attemptedIndices.has(index))
      .map((item) => item.answerId),
  };
}

/**
 * Downloads session selfies referenced in the batch concurrently so each archive ZIP remains
 * self-contained across storage or database platform migrations.
 */
export async function downloadSessionSelfiesConcurrently(
  sources: ReadonlyArray<SessionSelfieSource>,
  sessionsById: ReadonlyMap<string, ExportSessionRecord>,
  downloadSelfie: (path: string, provider: StorageProviderId) => Promise<Uint8Array | null>,
): Promise<Map<string, DownloadedSelfie>> {
  const result = new Map<string, DownloadedSelfie>();
  if (sources.length === 0) return result;

  let cursor = 0;
  async function runWorker() {
    while (cursor < sources.length) {
      const idx = cursor;
      cursor += 1;
      const src = sources[idx];
      if (!src) continue;
      const session = sessionsById.get(src.sessionId);
      if (!session) continue;

      const bytes = await downloadSelfie(src.selfiePath, src.selfieStorageProvider);
      if (!bytes || bytes.length === 0) continue;

      const archiveFilePath =
        session.selfieFile ??
        buildSelfieArchiveFilePath({
          interviewSlug: session.interviewSlug,
          sessionId: src.sessionId,
          selfieMime: src.selfieMime,
        });

      result.set(src.sessionId, {
        sessionId: src.sessionId,
        archiveFilePath,
        bytes,
        capturedAt: src.selfieCapturedAt
          ? src.selfieCapturedAt.toISOString()
          : (session.selfieCapturedAt ?? null),
      });
    }
  }

  const workerCount = Math.min(ARCHIVE_LIMITS.AUDIO_DOWNLOAD_CONCURRENCY, sources.length);
  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return result;
}

/**
 * Extracts question numbers and prompts from interview definitions for archive manifest paths.
 */
export function buildQuestionOrdinalMap(
  candidates: UnarchivedAudioCandidate[],
): Map<string, { number: number; prompt: string }> {
  const metaMap = new Map<string, { number: number; prompt: string }>();
  const parsedIds = new Set<string>();

  for (const c of candidates) {
    if (parsedIds.has(c.interviewId)) continue;
    parsedIds.add(c.interviewId);

    const parsed = interviewSchema.safeParse(c.definition);
    if (!parsed.success) continue;
    let ordinal = 0;
    for (const q of parsed.data.questions) {
      if (q.type !== 'end') {
        ordinal += 1;
        metaMap.set(`${c.interviewId}:${q.id}`, { number: ordinal, prompt: q.prompt });
      }
    }
  }
  return metaMap;
}

/**
 * Chunks downloaded audio recordings into platform-bounded multi-part ZIP packages,
 * embedding structured Excel (.xlsx), JSON, manifest.json, raw audio files, and session selfies per part.
 */
export async function buildArchiveZipPayloads(input: {
  batchId: string;
  downloaded: DownloadedCandidate[];
  sessionsById: Map<string, ExportSessionRecord>;
  selfiesBySessionId?: ReadonlyMap<string, DownloadedSelfie>;
  maxPartBytes: number;
  deleteAfterSend: boolean;
}): Promise<ZipPartPayload[]> {
  const parts = chunkArchiveItems(input.downloaded, input.maxPartBytes, 512 * 1024, {
    keyOf: (item) => item.candidate.sessionId,
    costOf: (sessionId) => input.selfiesBySessionId?.get(sessionId)?.bytes.byteLength ?? 0,
  });
  const totalParts = parts.length;
  const payloads: ZipPartPayload[] = [];

  for (let idx = 0; idx < totalParts; idx += 1) {
    const group = parts[idx];
    if (!group) continue;
    const partNumber = idx + 1;
    const manifestItems: ArchiveManifestItem[] = group.map((g) => ({
      answerId: g.candidate.answerId,
      sessionId: g.candidate.sessionId,
      sessionStatus: g.candidate.sessionStatus,
      interviewSlug: g.candidate.interviewSlug,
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

    const partSessionIds = [...new Set(group.map((g) => g.candidate.sessionId))];
    const sessionsForPart = partSessionIds
      .map((id) => input.sessionsById.get(id))
      .filter((s): s is ExportSessionRecord => Boolean(s));
    const partSelfies = partSessionIds
      .map((id) => input.selfiesBySessionId?.get(id))
      .filter((s): s is DownloadedSelfie => Boolean(s));

    const metadataJson = {
      batchId: input.batchId,
      partIndex: partNumber,
      totalParts,
      exportedAt: new Date().toISOString(),
      fileCount: manifestItems.length,
      sessionsIncluded: sessionsForPart.length,
      selfiesIncluded: partSelfies.length,
      items: manifestItems,
    };

    const batchShort = input.batchId.slice(0, 8);
    const partLabel = `${batchShort}-part-${String(partNumber).padStart(2, '0')}-of-${String(totalParts).padStart(2, '0')}`;
    const partDir = `parts/${partLabel}`;

    const xlsxBytes = await buildExportExcelBytes(sessionsForPart);
    const structuredJson = buildStructuredExportJson(sessionsForPart, {
      batchId: input.batchId,
      partIndex: partNumber,
      totalParts,
    });
    const structuredSql = buildStructuredExportSql(sessionsForPart, {
      batchId: input.batchId,
      partIndex: partNumber,
      totalParts,
    });

    const entries: ZipEntryInput[] = [
      {
        name: `${partDir}/${EXPORT_CONFIG.XLSX_FILENAME}`,
        data: xlsxBytes,
        compress: true,
      },
      {
        name: `${partDir}/${EXPORT_CONFIG.JSON_FILENAME}`,
        data: new TextEncoder().encode(structuredJson),
        compress: true,
      },
      {
        name: `${partDir}/${EXPORT_CONFIG.SQL_FILENAME}`,
        data: new TextEncoder().encode(structuredSql),
        compress: true,
      },
      {
        name: `${partDir}/manifest.json`,
        data: new TextEncoder().encode(JSON.stringify(metadataJson, null, 2)),
        compress: true,
      },
      ...group.map((g) => ({
        name: g.archiveFilePath,
        data: g.bytes,
        compress: false,
        mtime: new Date(g.candidate.createdAt),
      })),
      ...partSelfies.map((s) => ({
        name: s.archiveFilePath,
        data: s.bytes,
        compress: false,
        ...(s.capturedAt ? { mtime: new Date(s.capturedAt) } : {}),
      })),
    ];

    const zipBytes = buildZipArchive(entries);
    const rawBytesInPart = group.reduce((s, g) => s + g.sizeBytes, 0);
    const rawSelfieBytesInPart = partSelfies.reduce((s, sf) => s + sf.bytes.byteLength, 0);
    const selfieSummary =
      partSelfies.length > 0
        ? ` | Selfie: ${partSelfies.length} (${formatBytes(rawSelfieBytesInPart)})`
        : '';
    const slugs = [...new Set(group.map((g) => g.candidate.interviewSlug))].join(', ');
    const filename = `open-question-archive-${partLabel}.zip`;

    const summaryText = [
      `Archive Batch \`${input.batchId.slice(0, 8)}\` (${partNumber}/${totalParts})`,
      `Interview: ${slugs} | Sessions: ${sessionsForPart.length} | Audio: ${group.length} file (${formatBytes(rawBytesInPart)})${selfieSummary} | ZIP: ${formatBytes(zipBytes.length)}`,
      input.deleteAfterSend
        ? 'Storage cleanup: audio source files will be removed after delivery.'
        : 'Backup mode: source media files retained in configured object storage.',
    ].join('\n');

    payloads.push({
      filename,
      zipBytes,
      partIndex: partNumber,
      totalParts,
      fileCount: group.length,
      rawAudioBytes: rawBytesInPart,
      summaryText,
      metadataJson,
    });
  }

  return payloads;
}
