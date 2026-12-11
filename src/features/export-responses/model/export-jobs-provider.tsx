'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { EXPORT_CONFIG } from '@/shared/config';
import { triggerUrlDownload } from '@/shared/lib/utils';
import {
  buildExportExcelBlob,
  buildStructuredExportJson,
  type ExportFormat,
  type ExportSessionRecord,
} from '@/entities/session';
import { fetchExportSessionsPageClient } from '../api/sessions.client';
import {
  buildClientExportZipBlob,
  buildClientSelfiesZipBlob,
} from '../lib/export-zip.client';

export type ExportJobPhase =
  | 'fetching_data'
  | 'downloading_media'
  | 'building_file'
  | 'completed'
  | 'error'
  | 'cancelled';

export interface ExportJobState {
  id: string;
  title: string;
  format: ExportFormat;
  phase: ExportJobPhase;
  fetchedSessions: number;
  totalSessions: number;
  completedAudio: number;
  totalAudio: number;
  downloadedBytes: number;
  filename: string;
  downloadUrl: string | null;
  errorMessage: string | null;
  missingAudioCount: number;
  completedSummaryNote: string | null;
}

export interface StartExportJobInput {
  format: ExportFormat;
  title: string;
  tenantId?: string;
  interviewId?: string;
  sessionId?: string;
  sessionIds?: string[];
  status?: string;
  query?: string;
  filenamePrefix?: string;
}

interface ExportJobsContextValue {
  jobs: ExportJobState[];
  startExportJob: (input: StartExportJobInput) => void;
  cancelJob: (jobId: string) => void;
  dismissJob: (jobId: string) => void;
}

const ExportJobsContext = createContext<ExportJobsContextValue | null>(null);

function sanitizeFilenamePrefix(raw?: string): string {
  const cleaned = raw
    ?.trim()
    .toLowerCase()
    .replace(/[^a-z0-9-_]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned || 'jawaban-wawancara';
}

function resolveExportFileExtension(format: ExportFormat): string {
  switch (format) {
    case 'xlsx':
      return 'xlsx';
    case 'json':
      return 'json';
    case 'zip':
    case 'selfies_zip':
      return 'zip';
  }
}

export function ExportJobsProvider({ children }: { children: ReactNode }) {
  const [jobs, setJobs] = useState<ExportJobState[]>([]);
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const objectUrlsRef = useRef<Map<string, string>>(new Map());

  useEffect(() => {
    const controllers = controllersRef.current;
    const urls = objectUrlsRef.current;

    return () => {
      for (const ctrl of controllers.values()) {
        ctrl.abort();
      }
      controllers.clear();
      for (const url of urls.values()) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  const updateJob = useCallback((jobId: string, patch: Partial<ExportJobState>) => {
    setJobs((prev) => prev.map((job) => (job.id === jobId ? { ...job, ...patch } : job)));
  }, []);

  const cancelJob = useCallback(
    (jobId: string) => {
      const ctrl = controllersRef.current.get(jobId);
      if (ctrl) {
        ctrl.abort();
        controllersRef.current.delete(jobId);
      }
      updateJob(jobId, { phase: 'cancelled' });
    },
    [updateJob],
  );

  const dismissJob = useCallback((jobId: string) => {
    const ctrl = controllersRef.current.get(jobId);
    if (ctrl) {
      ctrl.abort();
      controllersRef.current.delete(jobId);
    }
    const oldUrl = objectUrlsRef.current.get(jobId);
    if (oldUrl) {
      URL.revokeObjectURL(oldUrl);
      objectUrlsRef.current.delete(jobId);
    }
    setJobs((prev) => prev.filter((job) => job.id !== jobId));
  }, []);

  const startExportJob = useCallback(
    (input: StartExportJobInput) => {
      const id =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
      const filename = `${sanitizeFilenamePrefix(input.filenamePrefix)}.${resolveExportFileExtension(input.format)}`;
      const controller = new AbortController();
      controllersRef.current.set(id, controller);

      const initialJob: ExportJobState = {
        id,
        title: input.title,
        format: input.format,
        phase: 'fetching_data',
        fetchedSessions: 0,
        totalSessions: 0,
        completedAudio: 0,
        totalAudio: 0,
        downloadedBytes: 0,
        filename,
        downloadUrl: null,
        errorMessage: null,
        missingAudioCount: 0,
        completedSummaryNote: null,
      };

      setJobs((prev) => [initialJob, ...prev.slice(0, 4)]);

      void (async () => {
        try {
          const allSessions: ExportSessionRecord[] = [];
          let page = 1;
          let hasNext = true;

          while (hasNext) {
            const pagePayload = await fetchExportSessionsPageClient(
              {
                tenantId: input.tenantId,
                interviewId: input.interviewId,
                sessionId: input.sessionId,
                sessionIds: input.sessionIds,
                status: input.status,
                query: input.query,
                page,
                pageSize: EXPORT_CONFIG.DEFAULT_SESSION_PAGE_SIZE,
              },
              controller.signal,
            );

            allSessions.push(...pagePayload.sessions);
            updateJob(id, {
              fetchedSessions: allSessions.length,
              totalSessions: pagePayload.totalSessions,
            });

            hasNext = pagePayload.hasNextPage;
            page += 1;
          }

          if (controller.signal.aborted) return;

          if (allSessions.length === 0) {
            updateJob(id, {
              phase: 'error',
              errorMessage: 'Tidak ada data jawaban yang cocok untuk diunduh.',
            });
            toast.info('Tidak ada data jawaban untuk diunduh.');
            return;
          }

          let outputBlob: Blob;
          let missingAudioCount = 0;
          let completedSummaryNote: string | null = null;

          if (input.format === 'xlsx') {
            updateJob(id, { phase: 'building_file' });
            outputBlob = await buildExportExcelBlob(allSessions);
          } else if (input.format === 'json') {
            updateJob(id, { phase: 'building_file' });
            const jsonText = buildStructuredExportJson(allSessions);
            outputBlob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
          } else if (input.format === 'selfies_zip') {
            updateJob(id, { phase: 'downloading_media' });
            const selfieResult = await buildClientSelfiesZipBlob({
              sessions: allSessions,
              signal: controller.signal,
              onSelfieProgress: ({ completed, total, bytes }) => {
                updateJob(id, {
                  completedAudio: completed,
                  totalAudio: total,
                  downloadedBytes: bytes,
                });
              },
              onBuildingArchive: () => {
                updateJob(id, { phase: 'building_file' });
              },
            });

            if (controller.signal.aborted) return;

            if (selfieResult.downloadedCount === 0 || !selfieResult.blob) {
              const noPhotoMsg = `Tidak ada foto selfie tersedia dari ${selfieResult.totalSessions} sesi.`;
              updateJob(id, { phase: 'error', errorMessage: noPhotoMsg });
              toast.info(noPhotoMsg);
              return;
            }

            outputBlob = selfieResult.blob;
            completedSummaryNote =
              selfieResult.sparseCount > 0
                ? `${selfieResult.downloadedCount}/${selfieResult.totalSessions} foto (${selfieResult.sparseCount} tanpa foto)`
                : `${selfieResult.downloadedCount}/${selfieResult.totalSessions} foto`;
          } else {
            updateJob(id, { phase: 'downloading_media' });
            const zipResult = await buildClientExportZipBlob({
              sessions: allSessions,
              signal: controller.signal,
              onAudioProgress: ({ completed, total, bytes }) => {
                updateJob(id, {
                  completedAudio: completed,
                  totalAudio: total,
                  downloadedBytes: bytes,
                });
              },
              onBuildingArchive: () => {
                updateJob(id, { phase: 'building_file' });
              },
            });
            outputBlob = zipResult.blob;
            missingAudioCount = zipResult.missingAudioPaths.length;
            if (missingAudioCount > 0) {
              completedSummaryNote = `${missingAudioCount} audio sudah diarsipkan`;
            }
          }

          if (controller.signal.aborted) return;

          const url = URL.createObjectURL(outputBlob);
          objectUrlsRef.current.set(id, url);

          updateJob(id, {
            phase: 'completed',
            downloadUrl: url,
            downloadedBytes: outputBlob.size,
            missingAudioCount,
            completedSummaryNote,
          });

          triggerUrlDownload(url, filename);
          toast.success(
            completedSummaryNote
              ? `Unduhan ${filename} siap (${completedSummaryNote}).`
              : `Unduhan ${filename} siap.`,
          );
        } catch (err) {
          if (
            controller.signal.aborted ||
            (err instanceof DOMException && err.name === 'AbortError')
          ) {
            updateJob(id, { phase: 'cancelled' });
            return;
          }

          const message = err instanceof Error ? err.message : 'Gagal menyiapkan unduhan.';
          updateJob(id, { phase: 'error', errorMessage: message });
          toast.error(message);
        } finally {
          controllersRef.current.delete(id);
        }
      })();
    },
    [updateJob],
  );

  return (
    <ExportJobsContext.Provider value={{ jobs, startExportJob, cancelJob, dismissJob }}>
      {children}
    </ExportJobsContext.Provider>
  );
}

export function useOptionalExportJobs(): ExportJobsContextValue | null {
  return useContext(ExportJobsContext);
}

export function useExportJobs(): ExportJobsContextValue {
  const ctx = useContext(ExportJobsContext);
  if (!ctx) {
    throw new Error('useExportJobs must be used inside ExportJobsProvider.');
  }
  return ctx;
}
