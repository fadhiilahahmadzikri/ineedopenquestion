import 'server-only';
import type { AudioStorageStats, SupabaseDatabaseQuotaStats } from '@/entities/answer';
import {
  clearAnswerAudioReferencesByIds,
  deleteBackedUpSessionsTx,
  getAudioStorageStats,
  getSupabaseDatabaseQuotaStats,
  listAllReferencedAudioPaths,
  listProviderAnswerAudioRefs,
  listPurgeableArchivedAudio,
  listPurgeableBackedUpSessions,
  markAnswersAudioArchivedTx,
} from '@/entities/answer/server';
import {
  clearSessionSelfieReferencesByIds,
  listAllReferencedSelfiePaths,
  listProviderSessionSelfieRefs,
  resolveProtectedLiveSessionIds,
} from '@/entities/session/server';
import { AUDIO_ORPHAN_MANUAL_MIN_AGE_MS } from '@/shared/config';
import type { AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { ok, type Result } from '@/shared/lib/result';
import type { StorageMediaKind, StorageProviderId } from '@/shared/api';
import {
  findOrphanObjectsAcrossProviders,
  getStorageDriverById,
  removeObjectsAcrossProviders,
  type StorageObjectRef,
} from '@/shared/api/server';
import { groupSessionEvents } from './archive-batch.server';
import type { PurgeArchiveMediaInput, PurgeBackedUpSessionsInput } from './contracts';

export interface PurgeBackedUpSessionsDeps {
  removeObjects: (items: StorageObjectRef[]) => Promise<void>;
  resolveProtectedSessions?: (tenantId?: string) => Promise<Result<string[], AppError>>;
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
  resolveProtectedSessions: (tenantId) => resolveProtectedLiveSessionIds(undefined, tenantId),
};

/**
 * Purges non-live sessions whose audio is backed up (or 0-answer empty sessions),
 * protecting only respondents currently holding an active WebSocket presence connection.
 */
export async function purgeBackedUpSessionsUseCase(
  input: PurgeBackedUpSessionsInput,
  deps: PurgeBackedUpSessionsDeps = DEFAULT_PURGE_DEPS,
  tenantId?: string,
): Promise<Result<PurgeBackedUpSessionsResult, AppError>> {
  const resolveProtected =
    deps.resolveProtectedSessions ??
    ((tid?: string) => resolveProtectedLiveSessionIds(undefined, tid));
  const protectedRes = await resolveProtected(tenantId);
  if (!protectedRes.ok) {
    return protectedRes;
  }

  const protectedSessionIds = protectedRes.value;
  const candidates = await listPurgeableBackedUpSessions({
    tenantId,
    interviewIds: input.interviewIds,
    olderThanDays: input.olderThanDays,
    protectedSessionIds,
    limit: 500,
  });

  if (candidates.length === 0) {
    const [stats, dbStats] = await Promise.all([
      getAudioStorageStats(undefined, protectedSessionIds, tenantId),
      getSupabaseDatabaseQuotaStats(protectedSessionIds, tenantId),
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
    tenantId,
  );

  serverLogger.info('Purged backed-up sessions from database and storage', {
    deletedSessions,
    deletedAnswers,
    deletedStorageFiles: storageItems.length,
    protectedActiveSessionsCount: protectedSessionIds.length,
  });

  const [stats, dbStats] = await Promise.all([
    getAudioStorageStats(undefined, protectedSessionIds, tenantId),
    getSupabaseDatabaseQuotaStats(protectedSessionIds, tenantId),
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
  resolveProtectedSessions?: (tenantId?: string) => Promise<Result<string[], AppError>>;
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
    resolveProtectedSessions: (tenantId) => resolveProtectedLiveSessionIds(undefined, tenantId),
  },
  tenantId?: string,
): Promise<Result<PurgeArchivedStorageResult, AppError>> {
  const resolveProtected =
    deps.resolveProtectedSessions ??
    ((tid?: string) => resolveProtectedLiveSessionIds(undefined, tid));
  const protectedRes = await resolveProtected(tenantId);
  if (!protectedRes.ok) {
    return protectedRes;
  }

  const protectedSessionIds = protectedRes.value;
  const candidates = await listPurgeableArchivedAudio({
    tenantId,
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

  // Only global platform / Master Admin purges may sweep bucket-wide unreferenced orphans.
  const orphanItems =
    !tenantId || deps.listOrphans
      ? await (deps.listOrphans ?? defaultFindAllOrphanMedia)({
          excludeSessionIds: new Set(protectedSessionIds),
        })
      : [];
  if (orphanItems.length > 0) {
    await deps.removeObjects(orphanItems);
  }

  return ok({
    deletedCount: candidates.length + orphanItems.length,
    deletedOrphanCount: orphanItems.length,
    protectedActiveSessionsCount: protectedSessionIds.length,
    stats: await getAudioStorageStats(undefined, protectedSessionIds, tenantId),
  });
}

export interface PurgeMediaCategoryDeps {
  removeObjects: (items: StorageObjectRef[]) => Promise<void>;
  resolveProtectedSessions?: (tenantId?: string) => Promise<Result<string[], AppError>>;
  listBucketKeys?: (
    provider: StorageProviderId,
    kind: StorageMediaKind,
  ) => Promise<Result<string[], AppError>>;
}

async function defaultListBucketKeys(
  provider: StorageProviderId,
  kind: StorageMediaKind,
): Promise<Result<string[], AppError>> {
  const driverRes = getStorageDriverById(provider);
  if (!driverRes.ok) return driverRes;
  const listed = await driverRes.value.listObjects({ kind });
  if (!listed.ok) return listed;
  return ok(listed.value.map((item) => item.key));
}

/**
 * Purges either audio answers or respondent selfies for one storage provider, strictly scoped to
 * the calling tenant unless running without `tenantId` (Master Admin platform scope, which also
 * sweeps unreferenced bucket objects). Always spares live WebSocket-active sessions.
 */
export async function purgeProviderMediaCategoryUseCase(
  input: PurgeArchiveMediaInput,
  deps: PurgeMediaCategoryDeps = {
    removeObjects: defaultRemoveStorageObjects,
    resolveProtectedSessions: (tenantId) => resolveProtectedLiveSessionIds(undefined, tenantId),
    listBucketKeys: defaultListBucketKeys,
  },
  tenantId?: string,
): Promise<Result<PurgeArchivedStorageResult, AppError>> {
  const resolveProtected =
    deps.resolveProtectedSessions ??
    ((tid?: string) => resolveProtectedLiveSessionIds(undefined, tid));
  const protectedRes = await resolveProtected(tenantId);
  if (!protectedRes.ok) {
    return protectedRes;
  }

  const protectedSessionIds = protectedRes.value;
  const protectedSet = new Set(protectedSessionIds);
  const kind: StorageMediaKind = input.mediaCategory === 'audio' ? 'audio' : 'image';

  const dbRefs =
    input.mediaCategory === 'audio'
      ? (await listProviderAnswerAudioRefs(input.provider, { tenantId })).map((r) => ({
          id: r.answerId,
          sessionId: r.sessionId,
          key: r.audioPath,
        }))
      : (await listProviderSessionSelfieRefs(input.provider, { tenantId })).map((r) => ({
          id: r.sessionId,
          sessionId: r.sessionId,
          key: r.selfiePath,
        }));

  const eligibleRefs = dbRefs.filter((r) => !protectedSet.has(r.sessionId));
  const protectedKeys = new Set(
    dbRefs.filter((r) => protectedSet.has(r.sessionId)).map((r) => r.key),
  );
  const dbKeys = new Set(eligibleRefs.map((r) => r.key));

  const orphanKeys: string[] = [];
  if (!tenantId) {
    const listKeys = deps.listBucketKeys ?? defaultListBucketKeys;
    const bucketRes = await listKeys(input.provider, kind);
    if (!bucketRes.ok) {
      return bucketRes;
    }
    for (const key of bucketRes.value) {
      if (!dbKeys.has(key) && !protectedKeys.has(key)) {
        orphanKeys.push(key);
      }
    }
  }

  const uniqueKeys = [...new Set([...dbKeys, ...orphanKeys])];
  if (uniqueKeys.length > 0) {
    await deps.removeObjects(
      uniqueKeys.map((key) => ({
        provider: input.provider,
        kind,
        key,
      })),
    );
  }

  const eligibleIds = eligibleRefs.map((r) => r.id);
  if (eligibleIds.length > 0) {
    if (input.mediaCategory === 'audio') {
      await clearAnswerAudioReferencesByIds(input.provider, eligibleIds);
    } else {
      await clearSessionSelfieReferencesByIds(input.provider, eligibleIds);
    }
  }

  serverLogger.info('Purged storage media category', {
    provider: input.provider,
    mediaCategory: input.mediaCategory,
    tenantScoped: Boolean(tenantId),
    deletedCount: uniqueKeys.length,
    deletedOrphanCount: orphanKeys.length,
    protectedActiveSessionsCount: protectedSessionIds.length,
  });

  return ok({
    deletedCount: uniqueKeys.length,
    deletedOrphanCount: orphanKeys.length,
    protectedActiveSessionsCount: protectedSessionIds.length,
    stats: await getAudioStorageStats(undefined, protectedSessionIds, tenantId),
  });
}
