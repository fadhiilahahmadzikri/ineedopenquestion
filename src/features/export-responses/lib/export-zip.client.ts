'use client';

import { zip, type AsyncZippable } from 'fflate';
import { EXPORT_CONFIG } from '@/shared/config';
import {
  buildExportExcelBlob,
  buildStructuredExportJson,
  type ExportAnswerRecord,
  type ExportSessionRecord,
} from '@/entities/session';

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

function compressZipAsync(entries: AsyncZippable, signal?: AbortSignal): Promise<Uint8Array<ArrayBuffer>> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException('Ekspor ZIP dibatalkan.', 'AbortError'));
      return;
    }

    let settled = false;
    const cancelZip = zip(entries, (err, data) => {
      if (settled) return;
      settled = true;
      signal?.removeEventListener('abort', onAbort);
      if (err) {
        reject(err);
        return;
      }
      const copy = new Uint8Array(new ArrayBuffer(data.byteLength));
      copy.set(data);
      resolve(copy);
    });

    function onAbort() {
      if (settled) return;
      settled = true;
      cancelZip();
      reject(new DOMException('Ekspor ZIP dibatalkan.', 'AbortError'));
    }

    signal?.addEventListener('abort', onAbort, { once: true });
  });
}

export async function buildClientExportZipBlob(options: {
  sessions: ReadonlyArray<ExportSessionRecord>;
  onAudioProgress?: (progress: { completed: number; total: number; bytes: number }) => void;
  onBuildingArchive?: () => void;
  signal?: AbortSignal;
}): Promise<BuildClientZipResult> {
  const { sessions, onAudioProgress, onBuildingArchive, signal } = options;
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

  const [xlsxBlob] = await Promise.all([buildExportExcelBlob(sessions)]);
  const xlsxBytes = new Uint8Array(await xlsxBlob.arrayBuffer());
  const jsonBytes = new TextEncoder().encode(buildStructuredExportJson(sessions));

  const zipFiles: AsyncZippable = {
    [EXPORT_CONFIG.XLSX_FILENAME]: [xlsxBytes, { level: 6 }],
    [EXPORT_CONFIG.JSON_FILENAME]: [jsonBytes, { level: 6 }],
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

  const archiveBytes = await compressZipAsync(zipFiles, signal);
  const blob = new Blob([archiveBytes], { type: 'application/zip' });

  return {
    blob,
    downloadedAudioCount,
    missingAudioPaths,
    totalBytes: blob.size,
  };
}
