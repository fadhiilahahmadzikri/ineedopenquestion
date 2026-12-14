import { unzipSync, zipSync } from 'fflate';
import { EXPORT_CONFIG } from '@/shared/config';
import type { CanonicalInputMethod } from '@/shared/config';
import type { ExportAnswerRecord, ExportSessionRecord } from './export-types';
import { buildStructuredExportJson } from './export-workbook';
import { buildExportExcelBytes } from './export-xlsx';

export interface MergeArchiveInput {
  filename: string;
  bytes: Uint8Array;
}

export interface MergeArchiveBatchSummary {
  batchId: string;
  expectedTotalParts: number | null;
  presentParts: number[];
  missingParts: number[];
  files: string[];
}

export interface MergeArchiveReport {
  mergedAt: string;
  sourceFiles: string[];
  totalSessions: number;
  totalAnswers: number;
  totalAudioFiles: number;
  totalSelfieFiles: number;
  batches: MergeArchiveBatchSummary[];
  missingAudioFiles: string[];
  missingSelfieFiles: string[];
  warnings: string[];
}

export interface MergeArchiveResult {
  masterZipBytes: Uint8Array;
  xlsxBytes: Uint8Array<ArrayBuffer>;
  jsonString: string;
  sessions: ExportSessionRecord[];
  report: MergeArchiveReport;
}

interface ParsedManifestItem {
  answerId?: string;
  audioMime?: string | null;
  audioSizeBytes?: number | null;
  supersededAt?: string | null;
  archiveFilePath?: string | null;
}

interface ParsedManifestJson {
  batchId?: string;
  partIndex?: number;
  totalParts?: number;
  items?: ParsedManifestItem[];
}

interface ParsedStructuredJson {
  sessions?: Array<{
    sessionId: string;
    interviewId?: string;
    interviewTitle: string;
    interviewSlug: string;
    respondentName: string | null;
    respondentAge?: number | null;
    status: string;
    startedAt: string;
    completedAt: string | null;
    selfieFile?: string | null;
    selfieCapturedAt?: string | null;
    answers?: Array<{
      answerId: string;
      questionNumber: number;
      questionId: string;
      questionPrompt: string;
      inputMethod: CanonicalInputMethod;
      polarity: 'positive' | 'negative' | null;
      polarityLabel: string | null;
      transcript: string | null;
      transcriptSource: 'web_speech' | 'server_stt' | 'none';
      audioDurationMs: number | null;
      audioMime?: string | null;
      audioSizeBytes?: number | null;
      audioFile: string | null;
      audioArchivedAt: string | null;
      supersededAt?: string | null;
      createdAt: string;
    }>;
  }>;
}

function isJsonArchiveEntry(entryPath: string): boolean {
  return entryPath === EXPORT_CONFIG.JSON_FILENAME || entryPath.endsWith(`/${EXPORT_CONFIG.JSON_FILENAME}`);
}

function isManifestEntry(entryPath: string): boolean {
  return entryPath === 'manifest.json' || entryPath.endsWith('/manifest.json');
}

function decodeUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

function mergeAnswerLists(
  existing: ExportAnswerRecord[],
  incoming: ExportAnswerRecord[],
): ExportAnswerRecord[] {
  const byId = new Map<string, ExportAnswerRecord>();
  for (const ans of existing) {
    byId.set(ans.answerId, ans);
  }
  for (const ans of incoming) {
    const prev = byId.get(ans.answerId);
    if (!prev) {
      byId.set(ans.answerId, ans);
      continue;
    }
    byId.set(ans.answerId, {
      ...prev,
      audioMime: prev.audioMime ?? ans.audioMime,
      audioSizeBytes: prev.audioSizeBytes ?? ans.audioSizeBytes,
      audioArchivedAt: prev.audioArchivedAt ?? ans.audioArchivedAt,
      audioFile: prev.audioFile ?? ans.audioFile,
      supersededAt: prev.supersededAt ?? ans.supersededAt,
      transcript: prev.transcript ?? ans.transcript,
    });
  }
  return Array.from(byId.values()).sort((a, b) => {
    if (a.questionNumber !== b.questionNumber) return a.questionNumber - b.questionNumber;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

function upsertBatchPart(
  batches: Map<string, { totalParts: number | null; parts: Set<number>; files: Set<string> }>,
  manifest: ParsedManifestJson,
  filename: string,
): void {
  if (!manifest.batchId) return;
  const entry = batches.get(manifest.batchId) ?? {
    totalParts: null,
    parts: new Set<number>(),
    files: new Set<string>(),
  };
  if (typeof manifest.totalParts === 'number' && manifest.totalParts > 0) {
    entry.totalParts = Math.max(entry.totalParts ?? 0, manifest.totalParts);
  }
  if (typeof manifest.partIndex === 'number' && manifest.partIndex > 0) {
    entry.parts.add(manifest.partIndex);
  }
  entry.files.add(filename);
  batches.set(manifest.batchId, entry);
}

/**
 * Merges multiple split archive ZIP parts (chunks or single-part exports) into one deduplicated
 * master ZIP containing consolidated Excel, JSON, merge report, and unified audio/selfie directories.
 */
export async function mergeArchiveZips(
  inputs: ReadonlyArray<MergeArchiveInput>,
): Promise<MergeArchiveResult> {
  if (inputs.length === 0) {
    throw new Error('Pilih minimal satu file ZIP untuk digabungkan.');
  }

  const sessionsById = new Map<string, ExportSessionRecord>();
  const audioByPath = new Map<string, Uint8Array>();
  const selfieByPath = new Map<string, Uint8Array>();
  const manifestMetaByAnswerId = new Map<string, ParsedManifestItem>();
  const batchTrackers = new Map<
    string,
    { totalParts: number | null; parts: Set<number>; files: Set<string> }
  >();
  const warnings: string[] = [];

  for (const input of inputs) {
    let entries: Record<string, Uint8Array>;
    try {
      entries = unzipSync(input.bytes);
    } catch {
      throw new Error(`File "${input.filename}" bukan arsip ZIP yang valid atau rusak.`);
    }

    let foundStructuredData = false;

    for (const [entryPath, rawBytes] of Object.entries(entries)) {
      if (isManifestEntry(entryPath)) {
        try {
          const parsed = JSON.parse(decodeUtf8(rawBytes)) as ParsedManifestJson;
          upsertBatchPart(batchTrackers, parsed, input.filename);
          for (const item of parsed.items ?? []) {
            if (item.answerId) {
              manifestMetaByAnswerId.set(item.answerId, item);
            }
          }
        } catch {
          warnings.push(`Gagal membaca manifest pada "${input.filename}" (${entryPath}).`);
        }
        continue;
      }

      if (isJsonArchiveEntry(entryPath)) {
        foundStructuredData = true;
        try {
          const parsed = JSON.parse(decodeUtf8(rawBytes)) as ParsedStructuredJson;
          for (const s of parsed.sessions ?? []) {
            if (!s.sessionId) continue;
            const mappedAnswers: ExportAnswerRecord[] = (s.answers ?? []).map((ans) => {
              const meta = manifestMetaByAnswerId.get(ans.answerId);
              return {
                answerId: ans.answerId,
                questionNumber: ans.questionNumber,
                questionId: ans.questionId,
                questionPrompt: ans.questionPrompt,
                inputMethod: ans.inputMethod,
                polarity: ans.polarity,
                polarityLabel: ans.polarityLabel,
                transcript: ans.transcript,
                transcriptSource: ans.transcriptSource,
                audioDurationMs: ans.audioDurationMs,
                audioMime: ans.audioMime ?? meta?.audioMime ?? null,
                audioSizeBytes: ans.audioSizeBytes ?? meta?.audioSizeBytes ?? null,
                audioArchivedAt: ans.audioArchivedAt,
                audioStreamUrl: null,
                audioDownloadUrl: null,
                audioFile: ans.audioFile ?? meta?.archiveFilePath ?? null,
                supersededAt: ans.supersededAt ?? meta?.supersededAt ?? null,
                supersededReason: null,
                createdAt: ans.createdAt,
              };
            });

            const existing = sessionsById.get(s.sessionId);
            if (!existing) {
              sessionsById.set(s.sessionId, {
                sessionId: s.sessionId,
                interviewId: s.interviewId ?? s.interviewSlug,
                interviewTitle: s.interviewTitle,
                interviewSlug: s.interviewSlug,
                respondentName: s.respondentName,
                respondentAge: typeof s.respondentAge === 'number' ? s.respondentAge : null,
                status: s.status,
                startedAt: s.startedAt,
                completedAt: s.completedAt,
                selfieFile: s.selfieFile ?? null,
                selfieCapturedAt: s.selfieCapturedAt ?? null,
                answers: mergeAnswerLists([], mappedAnswers),
              });
            } else {
              sessionsById.set(s.sessionId, {
                ...existing,
                respondentAge:
                  existing.respondentAge ??
                  (typeof s.respondentAge === 'number' ? s.respondentAge : null),
                completedAt: existing.completedAt ?? s.completedAt,
                selfieFile: existing.selfieFile ?? s.selfieFile ?? null,
                selfieCapturedAt: existing.selfieCapturedAt ?? s.selfieCapturedAt ?? null,
                answers: mergeAnswerLists(existing.answers, mappedAnswers),
              });
            }
          }
        } catch {
          warnings.push(`Gagal membaca ${EXPORT_CONFIG.JSON_FILENAME} di "${input.filename}".`);
        }
        continue;
      }

      if (entryPath.startsWith('audio/') && rawBytes.byteLength > 0) {
        const existingAudio = audioByPath.get(entryPath);
        if (existingAudio && existingAudio.byteLength !== rawBytes.byteLength) {
          warnings.push(
            `Konflik ukuran file audio duplikat pada path "${entryPath}" di "${input.filename}".`,
          );
          continue;
        }
        if (!existingAudio) {
          audioByPath.set(entryPath, rawBytes);
        }
        continue;
      }

      if (entryPath.startsWith('selfies/') && rawBytes.byteLength > 0) {
        const existingSelfie = selfieByPath.get(entryPath);
        if (existingSelfie && existingSelfie.byteLength !== rawBytes.byteLength) {
          warnings.push(
            `Konflik ukuran file selfie duplikat pada path "${entryPath}" di "${input.filename}".`,
          );
          continue;
        }
        if (!existingSelfie) {
          selfieByPath.set(entryPath, rawBytes);
        }
      }
    }

    if (!foundStructuredData) {
      warnings.push(
        `File "${input.filename}" tidak berisi ${EXPORT_CONFIG.JSON_FILENAME}; hanya audio yang dapat digabungkan.`,
      );
    }
  }

  // Enrich answers in case manifest.json appeared after jawaban-wawancara.json within the same ZIP
  const mergedSessions = Array.from(sessionsById.values())
    .map((session) => ({
      ...session,
      answers: session.answers.map((ans) => {
        const meta = manifestMetaByAnswerId.get(ans.answerId);
        return meta
          ? {
              ...ans,
              audioMime: ans.audioMime ?? meta.audioMime ?? null,
              audioSizeBytes: ans.audioSizeBytes ?? meta.audioSizeBytes ?? null,
              supersededAt: ans.supersededAt ?? meta.supersededAt ?? null,
            }
          : ans;
      }),
    }))
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt) || a.sessionId.localeCompare(b.sessionId));

  const batches: MergeArchiveBatchSummary[] = [];
  for (const [batchId, tracker] of batchTrackers.entries()) {
    const presentParts = Array.from(tracker.parts).sort((a, b) => a - b);
    const missingParts: number[] = [];
    if (tracker.totalParts) {
      for (let i = 1; i <= tracker.totalParts; i += 1) {
        if (!tracker.parts.has(i)) missingParts.push(i);
      }
      if (missingParts.length > 0) {
        warnings.push(
          `Batch ${batchId.slice(0, 8)} belum lengkap: part ${missingParts.join(', ')} dari ${tracker.totalParts} belum disertakan.`,
        );
      }
    }
    batches.push({
      batchId,
      expectedTotalParts: tracker.totalParts,
      presentParts,
      missingParts,
      files: Array.from(tracker.files),
    });
  }

  const missingAudioFiles: string[] = [];
  const missingSelfieFiles: string[] = [];
  for (const session of mergedSessions) {
    if (session.selfieFile && !selfieByPath.has(session.selfieFile)) {
      missingSelfieFiles.push(session.selfieFile);
    }
    for (const ans of session.answers) {
      if (ans.audioFile && !audioByPath.has(ans.audioFile)) {
        missingAudioFiles.push(ans.audioFile);
      }
    }
  }
  if (missingAudioFiles.length > 0) {
    warnings.push(
      `${missingAudioFiles.length} file audio yang tercatat di JSON belum ditemukan di arsip yang dipilih.`,
    );
  }
  if (missingSelfieFiles.length > 0) {
    warnings.push(
      `${missingSelfieFiles.length} file selfie yang tercatat di JSON belum ditemukan di arsip yang dipilih.`,
    );
  }

  const totalAnswers = mergedSessions.reduce((sum, s) => sum + s.answers.length, 0);
  const report: MergeArchiveReport = {
    mergedAt: new Date().toISOString(),
    sourceFiles: inputs.map((i) => i.filename),
    totalSessions: mergedSessions.length,
    totalAnswers,
    totalAudioFiles: audioByPath.size,
    totalSelfieFiles: selfieByPath.size,
    batches,
    missingAudioFiles,
    missingSelfieFiles,
    warnings,
  };

  const xlsxBytes = await buildExportExcelBytes(mergedSessions);
  const jsonString = buildStructuredExportJson(mergedSessions, {
    mergedFromFiles: inputs.map((i) => i.filename),
    totalAudioFiles: audioByPath.size,
    totalSelfieFiles: selfieByPath.size,
    incompleteBatches: batches.filter((b) => b.missingParts.length > 0).length,
  });

  const zipFiles: Record<string, [Uint8Array, { level: 0 | 6 }]> = {
    [EXPORT_CONFIG.XLSX_FILENAME]: [xlsxBytes, { level: 6 }],
    [EXPORT_CONFIG.JSON_FILENAME]: [new TextEncoder().encode(jsonString), { level: 6 }],
    'merge-report.json': [new TextEncoder().encode(JSON.stringify(report, null, 2)), { level: 6 }],
  };
  for (const audioPath of Array.from(audioByPath.keys()).sort()) {
    const audioBytes = audioByPath.get(audioPath);
    if (audioBytes) {
      zipFiles[audioPath] = [audioBytes, { level: 0 }];
    }
  }
  for (const selfiePath of Array.from(selfieByPath.keys()).sort()) {
    const selfieBytes = selfieByPath.get(selfiePath);
    if (selfieBytes) {
      zipFiles[selfiePath] = [selfieBytes, { level: 0 }];
    }
  }

  const masterZipBytes = zipSync(zipFiles);
  return {
    masterZipBytes,
    xlsxBytes,
    jsonString,
    sessions: mergedSessions,
    report,
  };
}
