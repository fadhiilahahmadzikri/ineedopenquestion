import 'server-only';
import type { AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import type { StorageMediaKind, StorageProviderId } from './contracts';
import { getStorageDriverById, listConfiguredStorageDrivers } from './registry.server';

export interface StorageObjectRef {
  provider: StorageProviderId;
  kind: StorageMediaKind;
  key: string;
}

export interface BatchRemoveFailure {
  provider: StorageProviderId;
  kind: StorageMediaKind;
  error: AppError;
}

export interface BatchRemoveResult {
  deletedCount: number;
  failed: BatchRemoveFailure[];
}

export async function removeObjectsAcrossProviders(
  items: readonly StorageObjectRef[],
): Promise<BatchRemoveResult> {
  const buckets = new Map<string, { provider: StorageProviderId; kind: StorageMediaKind; keys: Set<string> }>();

  for (const item of items) {
    if (!item.key) continue;
    const mapKey = `${item.provider}:${item.kind}`;
    let entry = buckets.get(mapKey);
    if (!entry) {
      entry = { provider: item.provider, kind: item.kind, keys: new Set<string>() };
      buckets.set(mapKey, entry);
    }
    entry.keys.add(item.key);
  }

  let deletedCount = 0;
  const failed: BatchRemoveFailure[] = [];

  for (const { provider, kind, keys } of buckets.values()) {
    const keyList = [...keys];
    if (keyList.length === 0) continue;

    const driverRes = getStorageDriverById(provider);
    if (!driverRes.ok) {
      serverLogger.error('storage_batch_remove_driver_unavailable', {
        provider,
        kind,
        count: keyList.length,
        code: driverRes.error.code,
      });
      failed.push({ provider, kind, error: driverRes.error });
      continue;
    }

    const rmRes = await driverRes.value.removeObjects({ kind, keys: keyList });
    if (!rmRes.ok) {
      serverLogger.error('storage_batch_remove_failed', {
        provider,
        kind,
        count: keyList.length,
        code: rmRes.error.code,
      });
      failed.push({ provider, kind, error: rmRes.error });
      continue;
    }

    deletedCount += keyList.length;
  }

  return { deletedCount, failed };
}

export async function findOrphanObjectsAcrossProviders(input: {
  kind: StorageMediaKind;
  listReferencedKeysByProvider: (provider: StorageProviderId) => Promise<Set<string>>;
  minAgeMs: number;
  excludeSessionIds?: ReadonlySet<string>;
}): Promise<StorageObjectRef[]> {
  const now = Date.now();
  const orphans: StorageObjectRef[] = [];

  for (const driver of listConfiguredStorageDrivers()) {
    const listRes = await driver.listObjects({ kind: input.kind });
    if (!listRes.ok) {
      serverLogger.error('storage_orphan_list_failed', {
        provider: driver.id,
        kind: input.kind,
        code: listRes.error.code,
      });
      continue;
    }

    const referenced = await input.listReferencedKeysByProvider(driver.id);
    for (const item of listRes.value) {
      if (referenced.has(item.key)) continue;
      if (input.minAgeMs > 0 && now - item.lastModifiedMs < input.minAgeMs) continue;

      const parts = item.key.split('/');
      const sessionId = parts.length >= 3 ? parts[1] : undefined;
      if (sessionId && input.excludeSessionIds?.has(sessionId)) continue;

      orphans.push({ provider: driver.id, kind: input.kind, key: item.key });
    }
  }

  return orphans;
}
