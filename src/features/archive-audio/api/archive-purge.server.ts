import 'server-only';
import type { AudioStorageStats, SupabaseDatabaseQuotaStats } from '@/entities/answer';
import {
  deleteBackedUpSessionsTx,
  getAudioStorageStats,
  getSupabaseDatabaseQuotaStats,
  listAllReferencedAudioPaths,
  listPurgeableArchivedAudio,
  listPurgeableBackedUpSessions,
  markAnswersAudioArchivedTx,
} from '@/entities/answer/server';
import {
  listAllReferencedSelfiePaths,
  resolveProtectedLiveSessionIds,
} from '@/entities/session/server';
import { AUDIO_ORPHAN_MANUAL_MIN_AGE_MS } from '@/shared/config';
import type { AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { ok, type Result } from '@/shared/lib/result';
import {
  findOrphanObjectsAcrossProviders,
  removeObjectsAcrossProviders,
  type StorageObjectRef,
} from '@/shared/api/server';
import { groupSessionEvents } from './archive-batch.server';
import type { PurgeBackedUpSessionsInput } from './contracts';

export interface PurgeBackedUpSessionsDeps {
  removeObjects: (items: StorageObjectRef[]) => Promise<void>;
  resolveProtectedSessions?: () => Promise<Result<string[], AppError>>;
}

export interface PurgeBackedUpSessionsResult {
  deletedSessions: number;
  deletedAnswers: number;
  deletedAudioFiles: number;
  protectedActiveSessionsCount: number;
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
}

async function defaultRemoveStorageObjects(items: StorageObjectRef[]): Promise<void> {
  if (items.length === 0) return;
  const rmRes = await removeObjectsAcrossProviders(items);
  if (rmRes.failed.length > 0) {
    throw new Error(rmRes.failed[0]!.error.message);
  }
}

const DEFAULT_PURGE_DEPS: PurgeBackedUpSessionsDeps = {
  removeObjects: defaultRemoveStorageObjects,
  resolveProtectedSessions: resolveProtectedLiveSessionIds,
};

/**
 * Purges non-live sessions whose audio is backed up (or 0-answer empty sessions),
 * protecting only respondents currently holding an active WebSocket presence connection.
 */
export async function purgeBackedUpSessionsUseCase(
  input: PurgeBackedUpSessionsInput,
  deps: PurgeBackedUpSessionsDeps = DEFAULT_PURGE_DEPS,
): Promise<Result<PurgeBackedUpSessionsResult, AppError>> {
  const resolveProtected = deps.resolveProtectedSessions ?? resolveProtectedLiveSessionIds;
  const protectedRes = await resolveProtected();
  if (!protectedRes.ok) {
    return protectedRes;
  }

  const protectedSessionIds = protectedRes.value;
  const candidates = await listPurgeableBackedUpSessions({
    interviewIds: input.interviewIds,
    olderThanDays: input.olderThanDays,
    protectedSessionIds,
    limit: 500,
  });

  if (candidates.length === 0) {
    const [stats, dbStats] = await Promise.all([
      getAudioStorageStats(undefined, protectedSessionIds),
      getSupabaseDatabaseQuotaStats(protectedSessionIds),
    ]);
    return ok({
      deletedSessions: 0,
      deletedAnswers: 0,
      deletedAudioFiles: 0,
      protectedActiveSessionsCount: protectedSessionIds.length,
      stats,
      dbStats,
    });
  }

  const storageItems: StorageObjectRef[] = [];
  for (const candidate of candidates) {
    for (const audioObj of candidate.audioObjects) {
      storageItems.push({ provider: audioObj.provider, kind: 'audio', key: audioObj.key });
    }
    if (candidate.selfieObject) {
      storageItems.push({
        provider: candidate.selfieObject.provider,
        kind: 'image',
        key: candidate.selfieObject.key,
      });
    }
  }

  if (storageItems.length > 0) {
    await deps.removeObjects(storageItems);
  }

  const { deletedSessions, deletedAnswers } = await deleteBackedUpSessionsTx(
    candidates.map((c) => c.sessionId),
    protectedSessionIds,
  );

  serverLogger.info('Purged backed-up sessions from database and storage', {
    deletedSessions,
    deletedAnswers,
    deletedStorageFiles: storageItems.length,
    protectedActiveSessionsCount: protectedSessionIds.length,
  });

  const [stats, dbStats] = await Promise.all([
    getAudioStorageStats(undefined, protectedSessionIds),
    getSupabaseDatabaseQuotaStats(protectedSessionIds),
  ]);

  return ok({
    deletedSessions,
    deletedAnswers,
    deletedAudioFiles: storageItems.filter((i) => i.kind === 'audio').length,
    protectedActiveSessionsCount: protectedSessionIds.length,
    stats,
    dbStats,
  });
}

export interface PurgeStorageDeps {
  removeObjects: (items: StorageObjectRef[]) => Promise<void>;
  resolveProtectedSessions?: () => Promise<Result<string[], AppError>>;
  listOrphans?: (options: { excludeSessionIds: Set<string> }) => Promise<StorageObjectRef[]>;
}

export interface PurgeArchivedStorageResult {
  deletedCount: number;
  deletedOrphanCount: number;
  protectedActiveSessionsCount: number;
  stats: AudioStorageStats;
}

async function defaultFindAllOrphanMedia(options: {
  excludeSessionIds: Set<string>;
}): Promise<StorageObjectRef[]> {
  const [audioOrphans, selfieOrphans] = await Promise.all([
    findOrphanObjectsAcrossProviders({
      kind: 'audio',
      listReferencedKeysByProvider: (provider) => listAllReferencedAudioPaths(provider),
      minAgeMs: AUDIO_ORPHAN_MANUAL_MIN_AGE_MS,
      excludeSessionIds: options.excludeSessionIds,
    }),
    findOrphanObjectsAcrossProviders({
      kind: 'image',
      listReferencedKeysByProvider: (provider) => listAllReferencedSelfiePaths(provider),
      minAgeMs: AUDIO_ORPHAN_MANUAL_MIN_AGE_MS,
      excludeSessionIds: options.excludeSessionIds,
    }),
  ]);
  return [...audioOrphans, ...selfieOrphans];
}

export async function purgeAlreadyArchivedStorageUseCase(
  deps: PurgeStorageDeps = {
    removeObjects: defaultRemoveStorageObjects,
    resolveProtectedSessions: resolveProtectedLiveSessionIds,
  },
): Promise<Result<PurgeArchivedStorageResult, AppError>> {
  const resolveProtected = deps.resolveProtectedSessions ?? resolveProtectedLiveSessionIds;
  const protectedRes = await resolveProtected();
  if (!protectedRes.ok) {
    return protectedRes;
  }

  const protectedSessionIds = protectedRes.value;
  const candidates = await listPurgeableArchivedAudio({
    limit: 500,
    protectedSessionIds,
  });

  if (candidates.length > 0) {
    await deps.removeObjects(
      candidates.map((c) => ({
        provider: c.audioStorageProvider,
        kind: 'audio' as const,
        key: c.audioPath,
      })),
    );
    await markAnswersAudioArchivedTx({
      batchId: null,
      answerIds: candidates.map((c) => c.answerId),
      clearAudioPath: true,
      sessionEventsToLog: groupSessionEvents(
        candidates.map((c) => ({ sessionId: c.sessionId, audioSizeBytes: 0 })),
      ),
    });
  }

  const findOrphans = deps.listOrphans ?? defaultFindAllOrphanMedia;
  const orphanItems = await findOrphans({
    excludeSessionIds: new Set(protectedSessionIds),
  });
  if (orphanItems.length > 0) {
    await deps.removeObjects(orphanItems);
  }

  return ok({
    deletedCount: candidates.length + orphanItems.length,
    deletedOrphanCount: orphanItems.length,
    protectedActiveSessionsCount: protectedSessionIds.length,
    stats: await getAudioStorageStats(undefined, protectedSessionIds),
  });
}
