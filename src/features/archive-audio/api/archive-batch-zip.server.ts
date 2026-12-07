import 'server-only';
import type { UnarchivedAudioCandidate } from '@/entities/answer';
import { interviewSchema } from '@/entities/interview';
import {
  buildExportExcelBytes,
  buildStructuredExportJson,
  type ExportSessionRecord,
} from '@/entities/session/server';
import { EXPORT_CONFIG } from '@/shared/config';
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
 * embedding structured Excel (.xlsx), JSON, manifest.json, and raw audio files per part.
 */
export async function buildArchiveZipPayloads(input: {
  batchId: string;
  downloaded: DownloadedCandidate[];
  sessionsById: Map<string, ExportSessionRecord>;
  maxPartBytes: number;
  deleteAfterSend: boolean;
}): Promise<ZipPartPayload[]> {
  const parts = chunkArchiveItems(input.downloaded, input.maxPartBytes);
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

    const metadataJson = {
      batchId: input.batchId,
      partIndex: partNumber,
      totalParts,
      exportedAt: new Date().toISOString(),
      fileCount: manifestItems.length,
      sessionsIncluded: sessionsForPart.length,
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
    ];

    const zipBytes = buildZipArchive(entries);
    const rawBytesInPart = group.reduce((s, g) => s + g.sizeBytes, 0);
    const slugs = [...new Set(group.map((g) => g.candidate.interviewSlug))].join(', ');
    const filename = `open-question-archive-${partLabel}.zip`;

    const summaryText = [
      `Archive Batch \`${input.batchId.slice(0, 8)}\` (${partNumber}/${totalParts})`,
      `Interview: ${slugs} | Sessions: ${sessionsForPart.length} | Audio: ${group.length} file (${formatBytes(rawBytesInPart)}) | ZIP: ${formatBytes(zipBytes.length)}`,
      input.deleteAfterSend
        ? 'Storage cleanup: audio source files will be removed after delivery.'
        : 'Backup mode: audio files retained in Supabase Storage.',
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
