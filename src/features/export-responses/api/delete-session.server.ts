import 'server-only';
import {
  listAllReferencedAudioPaths,
  listAudioPathsForSessionIds,
} from '@/entities/answer/server';
import {
  deleteSessionRow,
  deleteSessionRows,
  findExpiredSessionsForRetention,
  listAllReferencedSelfiePaths,
  listAuthorizedSessionIds,
  listSelfieSourcesForSessionIds,
} from '@/entities/session/server';
import { AUDIO_ORPHAN_MIN_AGE_HOURS } from '@/shared/config';
import { serverLogger } from '@/shared/lib/logger';
import {
  findOrphanObjectsAcrossProviders,
  removeObjectsAcrossProviders,
  type StorageObjectRef,
} from '@/shared/api/server';

export async function deleteSessionsAndAudioUseCase(
  sessionIds: string[],
  tenantId?: string,
): Promise<{ deletedCount: number; deletedIds: string[] }> {
  const uniqueIds = [...new Set(sessionIds)];
  if (uniqueIds.length === 0) {
    return { deletedCount: 0, deletedIds: [] };
  }

  const authorizedIds = await listAuthorizedSessionIds(uniqueIds, tenantId);
  if (authorizedIds.length === 0) {
    return { deletedCount: 0, deletedIds: [] };
  }

  const [audioRefs, selfieRefs] = await Promise.all([
    listAudioPathsForSessionIds(authorizedIds, tenantId),
    listSelfieSourcesForSessionIds(authorizedIds, tenantId),
  ]);

  const items: StorageObjectRef[] = audioRefs.map((ref) => ({
    provider: ref.provider,
    kind: 'audio',
    key: ref.key,
  }));

  for (const selfie of selfieRefs) {
    items.push({
      provider: selfie.selfieStorageProvider,
      kind: 'image',
      key: selfie.selfiePath,
    });
  }

  if (items.length > 0) {
    const rmRes = await removeObjectsAcrossProviders(items);
    if (rmRes.failed.length > 0) {
      throw new Error(rmRes.failed[0]!.error.message);
    }
  }

  const deletedIds = await deleteSessionRows(authorizedIds, tenantId);
  return { deletedCount: deletedIds.length, deletedIds };
}

export async function deleteSessionAndAudioUseCase(
  sessionId: string,
  tenantId?: string,
): Promise<boolean> {
  const res = await deleteSessionsAndAudioUseCase([sessionId], tenantId);
  return res.deletedCount > 0;
}

export async function runRetentionCleanupUseCase(): Promise<{
  deletedSessions: number;
  deletedOrphanObjects: number;
}> {
  const expired = await findExpiredSessionsForRetention();
  let deletedSessions = 0;

  for (const item of expired) {
    const items: StorageObjectRef[] = item.audioObjects.map((ref) => ({
      provider: ref.provider,
      kind: 'audio',
      key: ref.key,
    }));
    if (item.selfieObject) {
      items.push({
        provider: item.selfieObject.provider,
        kind: 'image',
        key: item.selfieObject.key,
      });
    }

    if (items.length > 0) {
      const rmRes = await removeObjectsAcrossProviders(items);
      if (rmRes.failed.length > 0) {
        serverLogger.error('Retention storage deletion failed for session', {
          sessionId: item.sessionId,
          code: rmRes.failed[0]!.error.code,
        });
        continue;
      }
    }

    await deleteSessionRow(item.sessionId);
    deletedSessions += 1;
  }

  const minAgeMs = AUDIO_ORPHAN_MIN_AGE_HOURS * 60 * 60 * 1000;
  const [audioOrphans, selfieOrphans] = await Promise.all([
    findOrphanObjectsAcrossProviders({
      kind: 'audio',
      listReferencedKeysByProvider: (provider) => listAllReferencedAudioPaths(provider),
      minAgeMs,
    }),
    findOrphanObjectsAcrossProviders({
      kind: 'image',
      listReferencedKeysByProvider: (provider) => listAllReferencedSelfiePaths(provider),
      minAgeMs,
    }),
  ]);

  const orphanItems = [...audioOrphans, ...selfieOrphans];
  const rmOrphansRes =
    orphanItems.length > 0 ? await removeObjectsAcrossProviders(orphanItems) : { deletedCount: 0 };

  serverLogger.info('Retention job finished', {
    deletedSessions,
    deletedOrphanObjects: rmOrphansRes.deletedCount,
  });

  return {
    deletedSessions,
    deletedOrphanObjects: rmOrphansRes.deletedCount,
  };
}
