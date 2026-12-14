import 'server-only';
import { desc, eq } from 'drizzle-orm';
import type { AudioStorageStats, SupabaseDatabaseQuotaStats } from '@/entities/answer';
import {
  countPendingBackupForDestinations,
  getAudioStorageStats,
  getSupabaseDatabaseQuotaStats,
} from '@/entities/answer/server';
import { listInterviewsForAdmin, type AdminInterviewSummary } from '@/entities/interview/server';
import { listLiveProtectedSessionIdsBestEffort } from '@/entities/session/server';
import { archiveBatches, getDb } from '@/shared/lib/db';
import type { ArchiveBatchSummary, MaskedDestination } from '../model/types';
import { reconcileAndNormalizeBatches, type ArchiveBatchDbRow } from './archive-batch-milestones.server';
import type { RunArchiveBatchInput } from './contracts';
import type { InterviewDestinationLink } from './destination-links.server';
import { listAllInterviewDestinationLinks, listMaskedDestinations } from './destinations.server';

export async function listArchiveBatches(
  tenantId?: string,
  limit = 30,
): Promise<ArchiveBatchSummary[]> {
  const db = getDb();
  const base = db.select().from(archiveBatches);
  const rows = tenantId
    ? await base
        .where(eq(archiveBatches.tenantId, tenantId))
        .orderBy(desc(archiveBatches.createdAt))
        .limit(limit)
    : await base.orderBy(desc(archiveBatches.createdAt)).limit(limit);

  return reconcileAndNormalizeBatches(rows as ArchiveBatchDbRow[]);
}

export async function getArchiveOverviewUseCase(
  readTenantId: string | undefined,
  destinationsTenantId: string,
): Promise<{
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
  destinations: MaskedDestination[];
  batches: ArchiveBatchSummary[];
  interviews: AdminInterviewSummary[];
  interviewLinks: InterviewDestinationLink[];
  pendingCounts: Record<string, { files: number; bytes: number }>;
}> {
  const protectedIdsPromise = listLiveProtectedSessionIdsBestEffort(undefined, readTenantId);
  const [stats, dbStats, destinations, batches, interviews, interviewLinks] = await Promise.all([
    protectedIdsPromise.then((ids) => getAudioStorageStats(undefined, ids, readTenantId)),
    protectedIdsPromise.then((ids) => getSupabaseDatabaseQuotaStats(ids, readTenantId)),
    listMaskedDestinations(destinationsTenantId),
    listArchiveBatches(readTenantId),
    listInterviewsForAdmin(readTenantId),
    listAllInterviewDestinationLinks(destinationsTenantId),
  ]);

  const linkedByDest = new Map<string, string[]>();
  for (const link of interviewLinks) {
    if (!link.isActive) continue;
    const list = linkedByDest.get(link.destinationId) ?? [];
    list.push(link.interviewId);
    linkedByDest.set(link.destinationId, list);
  }

  const pendingCounts = await countPendingBackupForDestinations(
    destinations.map((dest) => ({
      id: dest.id,
      linkedInterviewIds: linkedByDest.get(dest.id) ?? [],
    })),
    readTenantId,
  );

  return { stats, dbStats, destinations, batches, interviews, interviewLinks, pendingCounts };
}

export function resolveTargetInterviewIds(input: RunArchiveBatchInput): string[] | undefined {
  if (input.interviewIds && input.interviewIds.length > 0) {
    return [...new Set(input.interviewIds)];
  }
  return input.interviewId ? [input.interviewId] : undefined;
}

export async function resolveRemainingCounts(options: {
  tenantId: string;
  backupTargetDestinationId?: string;
  targetInterviewIds?: string[];
  input: RunArchiveBatchInput;
}): Promise<{ remainingFiles: number; remainingBytes: number }> {
  if (options.backupTargetDestinationId) {
    const counts = await countPendingBackupForDestinations(
      [
        {
          id: options.backupTargetDestinationId,
          linkedInterviewIds: options.targetInterviewIds ?? [],
        },
      ],
      options.tenantId,
    );
    const entry = counts[options.backupTargetDestinationId];
    return {
      remainingFiles: entry?.files ?? 0,
      remainingBytes: entry?.bytes ?? 0,
    };
  }

  return countRemainingForInput(
    await getAudioStorageStats(options.targetInterviewIds, [], options.tenantId),
    options.input,
  );
}

function countRemainingForInput(
  stats: AudioStorageStats,
  input: Pick<RunArchiveBatchInput, 'includeAbandoned' | 'includeInProgress'>,
): { remainingFiles: number; remainingBytes: number } {
  let remainingFiles = stats.unarchivedCompletedCount;
  let remainingBytes = stats.unarchivedCompletedBytes;
  if (input.includeAbandoned) {
    remainingFiles += stats.unarchivedAbandonedCount;
    remainingBytes += stats.unarchivedAbandonedBytes;
  }
  if (input.includeInProgress) {
    remainingFiles += stats.unarchivedInProgressCount;
    remainingBytes += stats.unarchivedInProgressBytes;
  }
  return { remainingFiles, remainingBytes };
}
