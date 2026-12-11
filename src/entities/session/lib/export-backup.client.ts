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
import type {
  ExportAnswerRecord,
  ExportSessionRecord,
  SelfieSparseReport,
} from './export-types';
import { buildStructuredExportJson } from './export-workbook';
import { buildExportExcelBlob } from './export-xlsx';
import {
  buildSelfieSparseReport,
  formatSelfieSparseReportText,
} from './selfie-archive-report';

interface ArchiveAssetTask {
  sessionId: string;
  archivePath: string;
  streamUrl: string;
}

export interface ZipAudioTask extends ArchiveAssetTask {
  answer: ExportAnswerRecord;
}

export interface BuildClientZipResult {
  blob: Blob;
  downloadedAudioCount: number;
  missingAudioPaths: string[];
  totalBytes: number;
}

export interface BuildSelfiesZipResult {
  blob: Blob | null;
  totalSessions: number;
  downloadedCount: number;
  sparseCount: number;
  totalBytes: number;
  report: SelfieSparseReport;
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

function collectSelfieTasks(sessions: ReadonlyArray<ExportSessionRecord>): ArchiveAssetTask[] {
  const tasks: ArchiveAssetTask[] = [];
  for (const session of sessions) {
    if (session.selfieUrl && session.selfieFile) {
      tasks.push({
        sessionId: session.sessionId,
        archivePath: session.selfieFile,
        streamUrl: session.selfieUrl,
      });
    }
  }
  return tasks;
}

async function fetchArchiveObjectsConcurrently<TTask extends ArchiveAssetTask>(options: {
  tasks: ReadonlyArray<TTask>;
  signal?: AbortSignal;
  initialDownloadedBytes?: number;
  onProgress?: (progress: { completed: number; total: number; bytes: number }) => void;
}): Promise<{
  entries: AsyncZippable;
  downloaded: Array<{ task: TTask; sizeBytes: number }>;
  failed: Array<{ task: TTask; httpStatus: number }>;
  downloadedBytes: number;
}> {
  const { tasks, signal, initialDownloadedBytes = 0, onProgress } = options;
  const total = tasks.length;
  let completed = 0;
  let downloadedBytes = initialDownloadedBytes;
  const entries: AsyncZippable = {};
  const downloaded: Array<{ task: TTask; sizeBytes: number }> = [];
  const failed: Array<{ task: TTask; httpStatus: number }> = [];

  onProgress?.({ completed: 0, total, bytes: downloadedBytes });

  if (total === 0) {
    return { entries, downloaded, failed, downloadedBytes };
  }

  let cursor = 0;
  const workerCount = Math.min(EXPORT_CONFIG.AUDIO_DOWNLOAD_CONCURRENCY, total);

  async function runWorker() {
    while (true) {
      if (signal?.aborted) {
        throw new DOMException('Ekspor ZIP dibatalkan.', 'AbortError');
      }
      const idx = cursor;
      cursor += 1;
      const task = tasks[idx];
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
        entries[task.archivePath] = [bytes, { level: 0 }];
        downloaded.push({ task, sizeBytes: bytes.byteLength });
        downloadedBytes += bytes.byteLength;
      } else {
        failed.push({ task, httpStatus: res.status });
      }

      completed += 1;
      onProgress?.({ completed, total, bytes: downloadedBytes });
    }
  }

  await Promise.all(Array.from({ length: workerCount }, () => runWorker()));
  return { entries, downloaded, failed, downloadedBytes };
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
  const audioRes = await fetchArchiveObjectsConcurrently({
    tasks: audioTasks,
    signal,
    onProgress: onAudioProgress,
  });

  const selfieTasks = collectSelfieTasks(sessions);
  const selfieRes = await fetchArchiveObjectsConcurrently({
    tasks: selfieTasks,
    signal,
    initialDownloadedBytes: audioRes.downloadedBytes,
  });

  if (signal?.aborted) {
    throw new DOMException('Ekspor ZIP dibatalkan.', 'AbortError');
  }

  const missingAudioPaths = [
    ...audioRes.failed.map((f) => `${f.task.archivePath} (HTTP ${f.httpStatus})`),
    ...selfieRes.failed.map((f) => `${f.task.archivePath} (HTTP ${f.httpStatus})`),
  ];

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
    ...audioRes.entries,
    ...selfieRes.entries,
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
    downloadedAudioCount: audioRes.downloaded.length,
    missingAudioPaths,
    totalBytes: blob.size,
  };
}

/**
 * Downloads only available session selfie images in their original format and bundles them
 * alongside structured TXT + JSON sparse reports explaining sessions without a photo.
 * Returns `blob: null` when zero selfie files could be downloaded.
 */
export async function buildSelfiesZipBlob(options: {
  sessions: ReadonlyArray<ExportSessionRecord>;
  onSelfieProgress?: (progress: { completed: number; total: number; bytes: number }) => void;
  onBuildingArchive?: () => void;
  signal?: AbortSignal;
}): Promise<BuildSelfiesZipResult> {
  const { sessions, onSelfieProgress, onBuildingArchive, signal } = options;
  const selfieTasks = collectSelfieTasks(sessions);

  const selfieRes = await fetchArchiveObjectsConcurrently({
    tasks: selfieTasks,
    signal,
    onProgress: onSelfieProgress,
  });

  if (signal?.aborted) {
    throw new DOMException('Ekspor foto selfie dibatalkan.', 'AbortError');
  }

  const downloadedBySessionId = new Map<string, { archiveFile: string; sizeBytes: number }>();
  for (const item of selfieRes.downloaded) {
    downloadedBySessionId.set(item.task.sessionId, {
      archiveFile: item.task.archivePath,
      sizeBytes: item.sizeBytes,
    });
  }

  const failedReasonBySessionId = new Map<string, string>();
  for (const item of selfieRes.failed) {
    failedReasonBySessionId.set(item.task.sessionId, `HTTP ${item.httpStatus}`);
  }

  const report = buildSelfieSparseReport({
    sessions,
    downloadedBySessionId,
    failedReasonBySessionId,
  });

  if (report.downloadedCount === 0) {
    return {
      blob: null,
      totalSessions: report.totalSessions,
      downloadedCount: 0,
      sparseCount: report.sparseCount,
      totalBytes: 0,
      report,
    };
  }

  onBuildingArchive?.();

  const encoder = new TextEncoder();
  const reportTextBytes = encoder.encode(formatSelfieSparseReportText(report));
  const reportJsonBytes = encoder.encode(JSON.stringify(report, null, 2));

  const zipFiles: AsyncZippable = {
    [EXPORT_CONFIG.SELFIE_REPORT_TXT_FILENAME]: [reportTextBytes, { level: 6 }],
    [EXPORT_CONFIG.SELFIE_REPORT_JSON_FILENAME]: [reportJsonBytes, { level: 6 }],
    ...selfieRes.entries,
  };

  const blob = await compressFilesToZipBlob(zipFiles, signal);

  return {
    blob,
    totalSessions: report.totalSessions,
    downloadedCount: report.downloadedCount,
    sparseCount: report.sparseCount,
    totalBytes: blob.size,
    report,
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
