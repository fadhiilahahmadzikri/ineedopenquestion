import 'server-only';
import { eq } from 'drizzle-orm';
import { formatArchiveStageLabel } from '@/shared/i18n';
import {
  ARCHIVE_LIMITS,
  type ArchiveBatchMilestone,
  type ArchiveStageKey,
} from '@/shared/config';
import { archiveBatches, getDb } from '@/shared/lib/db';
import { serverLogger } from '@/shared/lib/logger';
import type { ArchiveBatchStatus, ArchiveBatchSummary } from '../model/types';

export interface ArchiveBatchDbRow {
  id: string;
  interviewId: string | null;
  destinationIds: string[];
  status: ArchiveBatchStatus;
  fileCount: number;
  totalAudioBytes: number;
  zipPartCount: number;
  deletedFromStorage: boolean;
  errorMessage: string | null;
  currentStage: ArchiveStageKey | null;
  milestones: ArchiveBatchMilestone[];
  createdAt: Date;
  completedAt: Date | null;
}

/**
 * Finalizes any open in-progress milestones as done and appends a new in-progress stage.
 */
export function startMilestoneStage(
  milestones: ReadonlyArray<ArchiveBatchMilestone>,
  stage: ArchiveStageKey,
  detail?: string,
  nowIso: string = new Date().toISOString(),
): ArchiveBatchMilestone[] {
  const closed = milestones.map((item) =>
    item.status === 'in_progress'
      ? { ...item, status: 'done' as const, finishedAt: item.finishedAt ?? nowIso }
      : item,
  );
  return [
    ...closed,
    {
      stage,
      status: 'in_progress',
      startedAt: nowIso,
      finishedAt: null,
      detail: detail ?? null,
    },
  ];
}

/**
 * Closes active milestone(s) cleanly and appends the terminal completed milestone.
 */
export function completeAllMilestones(
  milestones: ReadonlyArray<ArchiveBatchMilestone>,
  detail?: string,
  nowIso: string = new Date().toISOString(),
): ArchiveBatchMilestone[] {
  const closed = milestones.map((item) =>
    item.status === 'in_progress'
      ? { ...item, status: 'done' as const, finishedAt: item.finishedAt ?? nowIso }
      : item,
  );
  return [
    ...closed,
    {
      stage: 'completed',
      status: 'done',
      startedAt: nowIso,
      finishedAt: nowIso,
      detail: detail ?? null,
    },
  ];
}

/**
 * Marks any active in-progress stage as failed and records terminal failure diagnostics.
 */
export function failMilestonesAtStage(
  milestones: ReadonlyArray<ArchiveBatchMilestone>,
  failedStage: ArchiveStageKey | null,
  errorMessage: string,
  nowIso: string = new Date().toISOString(),
): ArchiveBatchMilestone[] {
  const truncated = errorMessage.slice(0, 500);
  let closedActive = false;

  const updated = milestones.map((item) => {
    if (item.status !== 'in_progress') return item;
    closedActive = true;
    return {
      ...item,
      status: 'failed' as const,
      finishedAt: nowIso,
      detail: truncated,
    };
  });

  if (!closedActive && failedStage && failedStage !== 'failed') {
    updated.push({
      stage: failedStage,
      status: 'failed',
      startedAt: nowIso,
      finishedAt: nowIso,
      detail: truncated,
    });
  }

  updated.push({
    stage: 'failed',
    status: 'failed',
    startedAt: nowIso,
    finishedAt: nowIso,
    detail: truncated,
  });

  return updated;
}

/**
 * Returns true when a batch remains in 'sending' longer than the serverless execution threshold.
 */
export function isStaleSendingBatch(
  row: Pick<ArchiveBatchDbRow, 'status' | 'createdAt'>,
  nowMs: number = Date.now(),
): boolean {
  return (
    row.status === 'sending' &&
    nowMs - row.createdAt.getTime() > ARCHIVE_LIMITS.STALE_SENDING_THRESHOLD_MS
  );
}

function buildStaleTimeoutMessage(
  row: Pick<ArchiveBatchDbRow, 'currentStage' | 'createdAt'>,
  nowMs: number,
): string {
  const elapsedMinutes = Math.max(1, Math.round((nowMs - row.createdAt.getTime()) / 60_000));
  if (row.currentStage) {
    const stageLabel = formatArchiveStageLabel(row.currentStage);
    return `Pengiriman terhenti atau melebihi batas waktu saat tahap "${stageLabel}" (${elapsedMinutes} menit tanpa pembaruan). Rekaman audio tetap aman di storage.`;
  }
  return `Pengiriman terhenti atau melebihi batas waktu sebelum checkpoint tahap tercatat (${elapsedMinutes} menit tanpa pembaruan). Rekaman audio tetap aman di storage.`;
}

export function toBatchSummary(row: ArchiveBatchDbRow): ArchiveBatchSummary {
  return {
    id: row.id,
    interviewId: row.interviewId,
    destinationIds: row.destinationIds,
    status: row.status,
    fileCount: row.fileCount,
    totalAudioBytes: Number(row.totalAudioBytes),
    zipPartCount: row.zipPartCount,
    deletedFromStorage: row.deletedFromStorage,
    errorMessage: row.errorMessage,
    currentStage: row.currentStage ?? null,
    milestones: Array.isArray(row.milestones) ? row.milestones : [],
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
  };
}

/**
 * Reconciles stale 'sending' rows left behind by gateway timeouts before returning summaries.
 */
export async function reconcileAndNormalizeBatches(
  rows: ArchiveBatchDbRow[],
  nowMs: number = Date.now(),
): Promise<ArchiveBatchSummary[]> {
  const staleRows = rows.filter((row) => isStaleSendingBatch(row, nowMs));
  if (staleRows.length === 0) {
    return rows.map(toBatchSummary);
  }

  const db = getDb();
  const nowDate = new Date(nowMs);
  const nowIso = nowDate.toISOString();
  const reconciledById = new Map<string, ArchiveBatchDbRow>();

  for (const stale of staleRows) {
    const message = buildStaleTimeoutMessage(stale, nowMs);
    const existingMilestones = Array.isArray(stale.milestones) ? stale.milestones : [];
    const nextMilestones = failMilestonesAtStage(
      existingMilestones,
      stale.currentStage ?? 'uploading_destinations',
      message,
      nowIso,
    );

    await db
      .update(archiveBatches)
      .set({
        status: 'failed',
        currentStage: stale.currentStage ?? 'failed',
        milestones: nextMilestones,
        errorMessage: message.slice(0, 500),
        completedAt: nowDate,
      })
      .where(eq(archiveBatches.id, stale.id));

    serverLogger.warn('Reconciled stale archive batch left in sending state', {
      batchId: stale.id,
      previousStage: stale.currentStage ?? 'unknown',
    });

    reconciledById.set(stale.id, {
      ...stale,
      status: 'failed',
      currentStage: stale.currentStage ?? 'failed',
      milestones: nextMilestones,
      errorMessage: message.slice(0, 500),
      completedAt: nowDate,
    });
  }

  return rows.map((row) => toBatchSummary(reconciledById.get(row.id) ?? row));
}

/**
 * Transitions the persisted stage + milestone trace for an in-flight archive batch row.
 */
export async function persistArchiveBatchStage(options: {
  batchId: string;
  milestones: ReadonlyArray<ArchiveBatchMilestone>;
  stage: ArchiveStageKey;
  detail?: string;
  extra?: Partial<{
    status: ArchiveBatchStatus;
    zipPartCount: number;
    fileCount: number;
    totalAudioBytes: number;
  }>;
}): Promise<ArchiveBatchMilestone[]> {
  const nextMilestones = startMilestoneStage(options.milestones, options.stage, options.detail);
  const db = getDb();
  await db
    .update(archiveBatches)
    .set({
      currentStage: options.stage,
      milestones: nextMilestones,
      ...(options.extra ?? {}),
    })
    .where(eq(archiveBatches.id, options.batchId));
  return nextMilestones;
}
