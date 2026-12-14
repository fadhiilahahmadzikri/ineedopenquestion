'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { AudioStorageStats } from '@/entities/answer';
import { ApiHttpError } from '@/shared/api';
import { ARCHIVE_LIMITS } from '@/shared/config';
import {
  queueArchiveBatchClient,
  type ArchiveOverviewData,
} from '../api/archive.client';
import { archiveBatchPipeline } from '../model/destination-schemas';
import type { RunArchiveBatchInput } from '../api/contracts';
import type {
  ArchiveBatchRunResult,
  ArchiveBatchSummary,
  MaskedDestination,
} from './types';

export const ALL_INTERVIEWS_VALUE = '__all__';

export interface ArchiveQueueSummary {
  batchesRun: number;
  archivedFiles: number;
  deletedFiles: number;
  freedBytes: number;
  lastResult: ArchiveBatchRunResult;
}

export interface UseArchiveBatchQueueOptions {
  stats: AudioStorageStats;
  interviews: ArchiveOverviewData['interviews'];
  destinations: MaskedDestination[];
  interviewLinks: ArchiveOverviewData['interviewLinks'];
  batches: ArchiveBatchSummary[];
  onRefreshOverview: () => Promise<ArchiveOverviewData | null>;
  onBatchQueued?: (batch: ArchiveBatchSummary) => void;
}

function countEligibleRemaining(
  stats: AudioStorageStats,
  options: { includeAbandoned: boolean; includeInProgress: boolean; deleteAfterSend: boolean },
): number {
  let count = stats.unarchivedCompletedCount;
  if (options.includeAbandoned) count += stats.unarchivedAbandonedCount;
  if (!options.deleteAfterSend && options.includeInProgress) {
    count += stats.unarchivedInProgressCount;
  }
  return count;
}

/**
 * Lifted archive batch coordinator that outlives the trigger dialog so dispatching,
 * live overview polling, and auto-loop continuation continue smoothly in the background.
 */
export function useArchiveBatchQueue({
  stats,
  interviews,
  destinations,
  interviewLinks,
  batches,
  onRefreshOverview,
  onBatchQueued,
}: UseArchiveBatchQueueOptions) {
  const enabledDestinations = destinations.filter(
    (d) => d.isEnabled && d.credentialHealthy !== false,
  );
  const hasCompletedOrAbandoned =
    stats.unarchivedCompletedCount > 0 || stats.unarchivedAbandonedCount > 0;
  const defaultIncludeInProgress =
    !hasCompletedOrAbandoned && stats.unarchivedInProgressCount > 0;

  const [selectedInterviewId, setSelectedInterviewId] = useState<string>(ALL_INTERVIEWS_VALUE);
  const [selectedDestIds, setSelectedDestIds] = useState<string[]>(() =>
    enabledDestinations.map((d) => d.id),
  );
  const [includeAbandoned, setIncludeAbandoned] = useState(false);
  const [includeInProgress, setIncludeInProgress] = useState(defaultIncludeInProgress);
  const [includeSuperseded, setIncludeSuperseded] = useState(true);
  const [deleteAfterSend, setDeleteAfterSend] = useState(false);

  const [running, setRunning] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);
  const [pendingAutoLoop, setPendingAutoLoop] = useState<boolean | null>(null);
  const [summary, setSummary] = useState<ArchiveQueueSummary | null>(null);

  const stopRequestedRef = useRef(false);
  const activeBatchIdRef = useRef<string | null>(null);
  const activeInputRef = useRef<RunArchiveBatchInput | null>(null);
  const autoRunningRef = useRef(false);
  const advancingRef = useRef(false);
  const accumulatorRef = useRef({
    batchesRun: 0,
    archivedFiles: 0,
    deletedFiles: 0,
    freedBytes: 0,
  });

  const handleSelectMode = useCallback(
    (nextDeleteAfterSend: boolean) => {
      setDeleteAfterSend(nextDeleteAfterSend);
      if (nextDeleteAfterSend) {
        setIncludeInProgress(false);
      } else if (!hasCompletedOrAbandoned && stats.unarchivedInProgressCount > 0) {
        setIncludeInProgress(true);
      }
    },
    [hasCompletedOrAbandoned, stats.unarchivedInProgressCount],
  );

  const handleSelectInterview = useCallback(
    (nextId: string | null) => {
      if (!nextId) return;
      setSelectedInterviewId(nextId);

      if (nextId === ALL_INTERVIEWS_VALUE) {
        setSelectedDestIds(enabledDestinations.map((d) => d.id));
        return;
      }

      const linkedIds = new Set(
        interviewLinks
          .filter((link) => link.interviewId === nextId && link.isActive)
          .map((link) => link.destinationId),
      );
      setSelectedDestIds(enabledDestinations.filter((d) => linkedIds.has(d.id)).map((d) => d.id));
    },
    [enabledDestinations, interviewLinks],
  );

  const toggleDestinationId = useCallback((id: string, checked: boolean) => {
    setSelectedDestIds((prev) =>
      checked ? [...new Set([...prev, id])] : prev.filter((item) => item !== id),
    );
  }, []);

  const effectiveSelectedDestIds = selectedDestIds.filter((id) =>
    enabledDestinations.some((d) => d.id === id),
  );

  const selectedInterviewLabel =
    selectedInterviewId === ALL_INTERVIEWS_VALUE
      ? 'Semua Wawancara'
      : (interviews.find((item) => item.id === selectedInterviewId)?.title ?? 'Pilih wawancara');

  const requestBatchExecution = useCallback(
    (autoLoop: boolean) => {
      const res = archiveBatchPipeline.validate({
        ...(selectedInterviewId !== ALL_INTERVIEWS_VALUE
          ? { interviewId: selectedInterviewId }
          : {}),
        destinationIds: effectiveSelectedDestIds,
        includeAbandoned,
        includeInProgress: !deleteAfterSend && includeInProgress,
        includeSuperseded,
        deleteAfterSend,
      });
      if (!res.ok) {
        toast.error(res.firstError ?? 'Pilih minimal 1 saluran webhook yang aktif.');
        return;
      }
      setPendingAutoLoop(autoLoop);
    },
    [
      deleteAfterSend,
      effectiveSelectedDestIds,
      includeAbandoned,
      includeInProgress,
      includeSuperseded,
      selectedInterviewId,
    ],
  );

  const finalizeQueueRun = useCallback((archivedTotal: number) => {
    activeBatchIdRef.current = null;
    activeInputRef.current = null;
    autoRunningRef.current = false;
    setRunning(false);
    setAutoRunning(false);
    toast.success(
      archivedTotal > 0
        ? `${archivedTotal} file berhasil dikirim ke arsip.`
        : 'Proses pemeriksaan arsip selesai.',
    );
  }, []);

  const executeBatches = useCallback(
    async (autoLoop: boolean) => {
      if (effectiveSelectedDestIds.length === 0) {
        toast.error('Pilih minimal 1 saluran webhook yang aktif.');
        return;
      }

      const payload: RunArchiveBatchInput = {
        ...(selectedInterviewId !== ALL_INTERVIEWS_VALUE
          ? { interviewId: selectedInterviewId }
          : {}),
        destinationIds: effectiveSelectedDestIds,
        includeAbandoned,
        includeInProgress: !deleteAfterSend && includeInProgress,
        includeSuperseded,
        deleteAfterSend,
      };

      setPendingAutoLoop(null);
      setRunning(true);
      setAutoRunning(autoLoop);
      stopRequestedRef.current = false;
      autoRunningRef.current = autoLoop;
      activeInputRef.current = payload;
      accumulatorRef.current = {
        batchesRun: 0,
        archivedFiles: 0,
        deletedFiles: 0,
        freedBytes: 0,
      };

      try {
        const res = await queueArchiveBatchClient(payload);
        if (!res.queued || !res.batch) {
          setSummary({
            batchesRun: 1,
            archivedFiles: 0,
            deletedFiles: 0,
            freedBytes: 0,
            lastResult: res.runResult,
          });
          await onRefreshOverview();
          finalizeQueueRun(0);
          return;
        }

        activeBatchIdRef.current = res.batch.id;
        onBatchQueued?.(res.batch);
        toast.success('Pengiriman arsip dimulai di latar belakang.');
      } catch (error) {
        activeBatchIdRef.current = null;
        activeInputRef.current = null;
        autoRunningRef.current = false;
        setRunning(false);
        setAutoRunning(false);
        toast.error(
          error instanceof ApiHttpError
            ? error.message
            : 'Pengiriman paket gagal dimulai. Rekaman tetap aman tersimpan.',
        );
        await onRefreshOverview();
      }
    },
    [
      deleteAfterSend,
      effectiveSelectedDestIds,
      finalizeQueueRun,
      includeAbandoned,
      includeInProgress,
      includeSuperseded,
      onBatchQueued,
      onRefreshOverview,
      selectedInterviewId,
    ],
  );

  const pollOnce = useCallback(async () => {
    if (advancingRef.current) return;
    advancingRef.current = true;
    try {
      const latest = await onRefreshOverview();
      if (!latest) return;

      const trackedId = activeBatchIdRef.current;
      if (!trackedId) return;

      const tracked = latest.batches.find((item) => item.id === trackedId);
      if (!tracked) return;

      if (tracked.status === 'failed') {
        activeBatchIdRef.current = null;
        activeInputRef.current = null;
        autoRunningRef.current = false;
        setRunning(false);
        setAutoRunning(false);
        toast.error(
          tracked.errorMessage ??
            'Pengiriman paket gagal. Rekaman yang belum terkirim tetap aman tersimpan.',
        );
        return;
      }

      if (tracked.status !== 'completed' && tracked.status !== 'sent') {
        return;
      }

      const input = activeInputRef.current;
      const acc = accumulatorRef.current;
      acc.batchesRun += 1;
      acc.archivedFiles += tracked.fileCount;
      acc.deletedFiles += tracked.deletedFromStorage ? tracked.fileCount : 0;
      acc.freedBytes += tracked.deletedFromStorage ? tracked.totalAudioBytes : 0;

      const remainingFiles = input
        ? countEligibleRemaining(latest.stats, {
            includeAbandoned: input.includeAbandoned,
            includeInProgress: input.includeInProgress,
            deleteAfterSend: input.deleteAfterSend,
          })
        : 0;

      setSummary({
        batchesRun: acc.batchesRun,
        archivedFiles: acc.archivedFiles,
        deletedFiles: acc.deletedFiles,
        freedBytes: acc.freedBytes,
        lastResult: {
          batchId: tracked.id,
          archivedCount: tracked.fileCount,
          deletedCount: tracked.deletedFromStorage ? tracked.fileCount : 0,
          freedBytes: tracked.deletedFromStorage ? tracked.totalAudioBytes : 0,
          partsSent: tracked.zipPartCount,
          missingFromStorageCount: 0,
          remainingFiles,
          remainingBytes: 0,
        },
      });

      if (
        autoRunningRef.current &&
        !stopRequestedRef.current &&
        remainingFiles > 0 &&
        input
      ) {
        const nextRes = await queueArchiveBatchClient(input);
        if (nextRes.queued && nextRes.batch) {
          activeBatchIdRef.current = nextRes.batch.id;
          onBatchQueued?.(nextRes.batch);
          return;
        }
      }

      finalizeQueueRun(acc.archivedFiles);
    } catch (error) {
      activeBatchIdRef.current = null;
      activeInputRef.current = null;
      autoRunningRef.current = false;
      setRunning(false);
      setAutoRunning(false);
      toast.error(
        error instanceof ApiHttpError
          ? error.message
          : 'Gagal melanjutkan pengiriman paket berikutnya.',
      );
    } finally {
      advancingRef.current = false;
    }
  }, [finalizeQueueRun, onBatchQueued, onRefreshOverview]);

  const hasSendingBatch = batches.some((item) => item.status === 'sending');
  const shouldPoll = running || hasSendingBatch;

  useEffect(() => {
    if (!shouldPoll) return undefined;
    const timer = setInterval(() => {
      void pollOnce();
    }, ARCHIVE_LIMITS.LIVE_POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [pollOnce, shouldPoll]);

  const requestStop = useCallback(() => {
    stopRequestedRef.current = true;
  }, []);

  return {
    enabledDestinations,
    selectedInterviewId,
    selectedInterviewLabel,
    effectiveSelectedDestIds,
    includeAbandoned,
    setIncludeAbandoned,
    includeInProgress,
    setIncludeInProgress,
    includeSuperseded,
    setIncludeSuperseded,
    deleteAfterSend,
    running,
    autoRunning,
    pendingAutoLoop,
    setPendingAutoLoop,
    summary,
    hasCandidates:
      stats.unarchivedCompletedCount > 0 ||
      (includeAbandoned && stats.unarchivedAbandonedCount > 0) ||
      (!deleteAfterSend && includeInProgress && stats.unarchivedInProgressCount > 0),
    handleSelectMode,
    handleSelectInterview,
    toggleDestinationId,
    requestBatchExecution,
    executeBatches,
    requestStop,
  };
}

export type ArchiveBatchQueueController = ReturnType<typeof useArchiveBatchQueue>;
