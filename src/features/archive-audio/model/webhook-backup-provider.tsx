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
import { ApiHttpError } from '@/shared/api';
import { runArchiveBatchClient } from '../api/archive.client';

export type WebhookBackupJobStatus = 'running' | 'completed' | 'error';

export interface WebhookBackupJobState {
  destinationId: string;
  status: WebhookBackupJobStatus;
  processedFiles: number;
  totalFiles: number;
  batchesSent: number;
  errorMessage: string | null;
}

export interface LastCompletedBackupEvent {
  destinationId: string;
  destinationName: string;
  linkedInterviewIds: string[];
  processedFiles: number;
  batchesSent: number;
  completedAt: string;
}

export interface StartDestinationBackupInput {
  destinationId: string;
  destinationName: string;
  linkedInterviewIds: string[];
  initialPendingFiles: number;
}

interface WebhookBackupContextValue {
  jobsByDestinationId: Record<string, WebhookBackupJobState>;
  lastCompletedBackup: LastCompletedBackupEvent | null;
  dismissLastCompletedBackup: () => void;
  startDestinationBackup: (input: StartDestinationBackupInput) => void;
  cancelDestinationBackup: (destinationId: string) => void;
  registerRefreshCallback: (cb: () => Promise<void>) => () => void;
}

const WebhookBackupContext = createContext<WebhookBackupContextValue | null>(null);

const COMPLETED_BAR_CLEAR_DELAY_MS = 2400;
const ERROR_BAR_CLEAR_DELAY_MS = 4000;

export function WebhookBackupProvider({ children }: { children: ReactNode }) {
  const [jobsByDestinationId, setJobsByDestinationId] = useState<
    Record<string, WebhookBackupJobState>
  >({});
  const [lastCompletedBackup, setLastCompletedBackup] = useState<LastCompletedBackupEvent | null>(
    null,
  );
  const controllersRef = useRef<Map<string, AbortController>>(new Map());
  const clearTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const refreshCallbacksRef = useRef<Set<() => Promise<void>>>(new Set());

  const clearScheduledTimer = useCallback((destinationId: string) => {
    const existing = clearTimersRef.current.get(destinationId);
    if (existing !== undefined) {
      clearTimeout(existing);
      clearTimersRef.current.delete(destinationId);
    }
  }, []);

  const scheduleJobCleanup = useCallback(
    (destinationId: string, delayMs: number) => {
      clearScheduledTimer(destinationId);
      const timer = setTimeout(() => {
        clearTimersRef.current.delete(destinationId);
        setJobsByDestinationId((prev) => {
          const next = { ...prev };
          delete next[destinationId];
          return next;
        });
      }, delayMs);
      clearTimersRef.current.set(destinationId, timer);
    },
    [clearScheduledTimer],
  );

  const removeJobImmediately = useCallback(
    (destinationId: string) => {
      clearScheduledTimer(destinationId);
      setJobsByDestinationId((prev) => {
        if (!(destinationId in prev)) return prev;
        const next = { ...prev };
        delete next[destinationId];
        return next;
      });
    },
    [clearScheduledTimer],
  );

  const notifyRefreshCallbacks = useCallback(async () => {
    const callbacks = [...refreshCallbacksRef.current];
    await Promise.allSettled(callbacks.map((cb) => cb()));
  }, []);

  useEffect(() => {
    const controllers = controllersRef.current;
    const timers = clearTimersRef.current;

    return () => {
      for (const ctrl of controllers.values()) {
        ctrl.abort();
      }
      controllers.clear();
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  const dismissLastCompletedBackup = useCallback(() => {
    setLastCompletedBackup(null);
  }, []);

  const registerRefreshCallback = useCallback((cb: () => Promise<void>) => {
    refreshCallbacksRef.current.add(cb);
    return () => {
      refreshCallbacksRef.current.delete(cb);
    };
  }, []);

  const cancelDestinationBackup = useCallback((destinationId: string) => {
    const ctrl = controllersRef.current.get(destinationId);
    if (ctrl) {
      ctrl.abort();
    }
  }, []);

  const startDestinationBackup = useCallback(
    (input: StartDestinationBackupInput) => {
      const { destinationId, destinationName, linkedInterviewIds, initialPendingFiles } = input;
      if (controllersRef.current.has(destinationId)) return;

      clearScheduledTimer(destinationId);
      const controller = new AbortController();
      controllersRef.current.set(destinationId, controller);

      setJobsByDestinationId((prev) => ({
        ...prev,
        [destinationId]: {
          destinationId,
          status: 'running',
          processedFiles: 0,
          totalFiles: initialPendingFiles,
          batchesSent: 0,
          errorMessage: null,
        },
      }));

      void (async () => {
        let batchesSent = 0;
        let processedFiles = 0;
        let totalFiles = initialPendingFiles;

        try {
          while (!controller.signal.aborted) {
            const res = await runArchiveBatchClient(
              {
                destinationIds: [destinationId],
                ...(linkedInterviewIds.length > 0 ? { interviewIds: linkedInterviewIds } : {}),
                includeAbandoned: true,
                includeInProgress: true,
                includeSuperseded: true,
                deleteAfterSend: false,
              },
              { signal: controller.signal },
            );

            batchesSent += 1;
            processedFiles += res.archivedCount;
            totalFiles = Math.max(totalFiles, processedFiles + res.remainingFiles);

            setJobsByDestinationId((prev) => ({
              ...prev,
              [destinationId]: {
                destinationId,
                status: 'running',
                processedFiles,
                totalFiles,
                batchesSent,
                errorMessage: null,
              },
            }));

            if (res.remainingFiles === 0 || res.archivedCount === 0) {
              break;
            }
          }

          if (controller.signal.aborted) {
            removeJobImmediately(destinationId);
            toast.info(`Backup "${destinationName}" dibatalkan.`);
            await notifyRefreshCallbacks();
            return;
          }

          if (batchesSent === 1 && processedFiles === 0) {
            removeJobImmediately(destinationId);
            toast.info(`Semua rekaman untuk "${destinationName}" sudah ter-backup.`);
            await notifyRefreshCallbacks();
            return;
          }

          const finalTotal = Math.max(totalFiles, processedFiles);
          setJobsByDestinationId((prev) => ({
            ...prev,
            [destinationId]: {
              destinationId,
              status: 'completed',
              processedFiles,
              totalFiles: finalTotal,
              batchesSent,
              errorMessage: null,
            },
          }));
          toast.success(`Backup "${destinationName}" selesai (${processedFiles} file terkirim).`);
          setLastCompletedBackup({
            destinationId,
            destinationName,
            linkedInterviewIds,
            processedFiles,
            batchesSent,
            completedAt: new Date().toISOString(),
          });
          await notifyRefreshCallbacks();
          scheduleJobCleanup(destinationId, COMPLETED_BAR_CLEAR_DELAY_MS);
        } catch (error) {
          if (
            controller.signal.aborted ||
            (error instanceof DOMException && error.name === 'AbortError')
          ) {
            removeJobImmediately(destinationId);
            toast.info(`Backup "${destinationName}" dibatalkan.`);
            await notifyRefreshCallbacks();
            return;
          }

          const message =
            error instanceof ApiHttpError ? error.message : 'Gagal mengirim backup ke webhook.';
          setJobsByDestinationId((prev) => ({
            ...prev,
            [destinationId]: {
              destinationId,
              status: 'error',
              processedFiles,
              totalFiles,
              batchesSent,
              errorMessage: message,
            },
          }));
          toast.error(message);
          await notifyRefreshCallbacks();
          scheduleJobCleanup(destinationId, ERROR_BAR_CLEAR_DELAY_MS);
        } finally {
          controllersRef.current.delete(destinationId);
        }
      })();
    },
    [clearScheduledTimer, notifyRefreshCallbacks, removeJobImmediately, scheduleJobCleanup],
  );

  return (
    <WebhookBackupContext.Provider
      value={{
        jobsByDestinationId,
        lastCompletedBackup,
        dismissLastCompletedBackup,
        startDestinationBackup,
        cancelDestinationBackup,
        registerRefreshCallback,
      }}
    >
      {children}
    </WebhookBackupContext.Provider>
  );
}

export function useWebhookBackup(): WebhookBackupContextValue {
  const ctx = useContext(WebhookBackupContext);
  if (!ctx) {
    throw new Error('useWebhookBackup must be used within WebhookBackupProvider.');
  }
  return ctx;
}
