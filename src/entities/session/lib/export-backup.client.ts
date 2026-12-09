'use client';

import type { AsyncZippable } from 'fflate';
import { EXPORT_CONFIG } from '@/shared/config';
import {
  compressFilesToZipBlob,
  triggerBlobDownload,
  triggerJsonDownload,
} from '@/shared/lib/utils';
import { fetchExportSessionsPageClient } from '../api/export-sessions.client';
import { buildStructuredExportSql } from './export-sql';
import type { ExportAnswerRecord, ExportSessionRecord } from './export-types';
import { buildStructuredExportJson } from './export-workbook';
import { buildExportExcelBlob } from './export-xlsx';

export interface ZipAudioTask {
  sessionId: string;
  answer: ExportAnswerRecord;
  archivePath: string;
  streamUrl: string;
}

export interface BuildClientZipResult {
  blob: Blob;
  downloadedAudioCount: number;
  missingAudioPaths: string[];
  totalBytes: number;
}

function collectAudioTasks(sessions: ReadonlyArray<ExportSessionRecord>): ZipAudioTask[] {
  const tasks: ZipAudioTask[] = [];
  for (const session of sessions) {
    for (const answer of session.answers) {
      if (answer.audioStreamUrl && answer.audioFile) {
        tasks.push({
          sessionId: session.sessionId,
          answer,
          archivePath: answer.audioFile,
          streamUrl: answer.audioStreamUrl,
        });
      }
    }
  }
  return tasks;
}

function collectSelfieTasks(
  sessions: ReadonlyArray<ExportSessionRecord>,
): Array<{ archivePath: string; streamUrl: string }> {
  const tasks: Array<{ archivePath: string; streamUrl: string }> = [];
  for (const session of sessions) {
    if (session.selfieUrl && session.selfieFile) {
      tasks.push({
        archivePath: session.selfieFile,
        streamUrl: session.selfieUrl,
      });
    }
  }
  return tasks;
}

/**
 * Shared client ZIP builder packing Excel, JSON, PostgreSQL SQL snapshot, audio streams,
 * and session selfies into a single portable archive Blob.
 */
export async function buildSessionsZipBlob(options: {
  sessions: ReadonlyArray<ExportSessionRecord>;
  buildExcelBlob?: (sessions: ReadonlyArray<ExportSessionRecord>) => Promise<Blob>;
  extraFiles?: AsyncZippable;
  onAudioProgress?: (progress: { completed: number; total: number; bytes: number }) => void;
  onBuildingArchive?: () => void;
  signal?: AbortSignal;
}): Promise<BuildClientZipResult> {
  const {
    sessions,
    buildExcelBlob = buildExportExcelBlob,
    extraFiles,
    onAudioProgress,
    onBuildingArchive,
    signal,
  } = options;
  const audioTasks = collectAudioTasks(sessions);
  const totalAudio = audioTasks.length;

  let completedAudio = 0;
  let downloadedAudioCount = 0;
  let downloadedBytes = 0;
  const missingAudioPaths: string[] = [];
  const audioEntries: AsyncZippable = {};

  onAudioProgress?.({ completed: 0, total: totalAudio, bytes: 0 });

  let cursor = 0;
  const workerCount = Math.min(EXPORT_CONFIG.AUDIO_DOWNLOAD_CONCURRENCY, Math.max(1, totalAudio));

  async function runWorker() {
    while (true) {
      if (signal?.aborted) {
        throw new DOMException('Ekspor ZIP dibatalkan.', 'AbortError');
      }
      const idx = cursor;
      cursor += 1;
      const task = audioTasks[idx];
      if (!task) break;

      const res = await fetch(task.streamUrl, {
        credentials: 'same-origin',
        signal,
      });

      if (res.status === 401 || res.status === 403) {
        throw new Error('Sesi login admin berakhir. Silakan login kembali.');
      }

      if (res.ok) {
        const buf = await res.arrayBuffer();
        const bytes = new Uint8Array(buf);
        audioEntries[task.archivePath] = [bytes, { level: 0 }];
        downloadedAudioCount += 1;
        downloadedBytes += bytes.byteLength;
      } else {
        missingAudioPaths.push(`${task.archivePath} (HTTP ${res.status})`);
      }

      completedAudio += 1;
      onAudioProgress?.({
        completed: completedAudio,
        total: totalAudio,
        bytes: downloadedBytes,
      });
    }
  }

  if (totalAudio > 0) {
    await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  }

  const selfieTasks = collectSelfieTasks(sessions);
  for (const selfieTask of selfieTasks) {
    if (signal?.aborted) {
      throw new DOMException('Ekspor ZIP dibatalkan.', 'AbortError');
    }
    const res = await fetch(selfieTask.streamUrl, {
      credentials: 'same-origin',
      signal,
    });
    if (res.status === 401 || res.status === 403) {
      throw new Error('Sesi login admin berakhir. Silakan login kembali.');
    }
    if (res.ok) {
      const buf = await res.arrayBuffer();
      const bytes = new Uint8Array(buf);
      audioEntries[selfieTask.archivePath] = [bytes, { level: 0 }];
      downloadedBytes += bytes.byteLength;
    } else {
      missingAudioPaths.push(`${selfieTask.archivePath} (HTTP ${res.status})`);
    }
  }

  if (signal?.aborted) {
    throw new DOMException('Ekspor ZIP dibatalkan.', 'AbortError');
  }

  onBuildingArchive?.();

  const xlsxBlob = await buildExcelBlob(sessions);
  const xlsxBytes = new Uint8Array(await xlsxBlob.arrayBuffer());
  const jsonBytes = new TextEncoder().encode(buildStructuredExportJson(sessions));
  const sqlBytes = new TextEncoder().encode(buildStructuredExportSql(sessions));

  const zipFiles: AsyncZippable = {
    [EXPORT_CONFIG.XLSX_FILENAME]: [xlsxBytes, { level: 6 }],
    [EXPORT_CONFIG.JSON_FILENAME]: [jsonBytes, { level: 6 }],
    [EXPORT_CONFIG.SQL_FILENAME]: [sqlBytes, { level: 6 }],
    ...extraFiles,
    ...audioEntries,
  };

  if (missingAudioPaths.length > 0) {
    const noticeText = [
      'Beberapa berkas rekaman audio tidak tersedia di penyimpanan saat ZIP dibuat:',
      ...missingAudioPaths.map((line) => `- ${line}`),
    ].join('\n');
    zipFiles[EXPORT_CONFIG.MISSING_AUDIO_REPORT_FILENAME] = [
      new TextEncoder().encode(noticeText),
      { level: 6 },
    ];
  }

  const blob = await compressFilesToZipBlob(zipFiles, signal);

  return {
    blob,
    downloadedAudioCount,
    missingAudioPaths,
    totalBytes: blob.size,
  };
}

/**
 * Downloads a full local ZIP backup (Excel + JSON + SQL + audio + selfies) for matching sessions
 * before permanent deletion runs, falling back to JSON when zero session records match.
 */
export async function downloadSessionsBackupZip(options: {
  tenantId?: string;
  interviewId?: string;
  sessionId?: string;
  sessionIds?: string[];
  filenamePrefix: string;
  includeHistory?: boolean;
  fallbackJsonFilename?: string;
  fallbackData?: unknown;
}): Promise<{ downloaded: boolean; sessionCount: number; filename: string }> {
  const allSessions: ExportSessionRecord[] = [];
  let page = 1;
  let hasNext = true;

  while (hasNext) {
    const payload = await fetchExportSessionsPageClient({
      tenantId: options.tenantId,
      interviewId: options.interviewId,
      sessionId: options.sessionId,
      sessionIds: options.sessionIds,
      page,
      pageSize: EXPORT_CONFIG.DEFAULT_SESSION_PAGE_SIZE,
    });
    allSessions.push(...payload.sessions);
    hasNext = payload.hasNextPage;
    page += 1;
  }

  if (allSessions.length === 0) {
    if (options.fallbackData !== undefined) {
      const jsonFilename = options.fallbackJsonFilename ?? `${options.filenamePrefix}.json`;
      triggerJsonDownload(options.fallbackData, jsonFilename);
      return { downloaded: true, sessionCount: 0, filename: jsonFilename };
    }
    return { downloaded: false, sessionCount: 0, filename: `${options.filenamePrefix}.zip` };
  }

  const extraFiles: AsyncZippable | undefined =
    options.fallbackData !== undefined && options.fallbackJsonFilename
      ? {
          [options.fallbackJsonFilename]: [
            new TextEncoder().encode(JSON.stringify(options.fallbackData, null, 2)),
            { level: 6 },
          ],
        }
      : undefined;

  const result = await buildSessionsZipBlob({
    sessions: allSessions,
    extraFiles,
  });
  const filename = `${options.filenamePrefix}.zip`;
  triggerBlobDownload(result.blob, filename);
  return { downloaded: true, sessionCount: allSessions.length, filename };
}
