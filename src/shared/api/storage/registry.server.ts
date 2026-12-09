import 'server-only';
import { eq } from 'drizzle-orm';
import { getDb, storageSettings } from '@/shared/lib/db';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { STORAGE_PROVIDERS, type StorageProviderId, type StorageProviderStatus } from './contracts';
import type { StorageDriver } from './ports';
import { R2StorageDriver } from './r2.driver';
import { SupabaseStorageDriver } from './supabase.driver';

const DRIVERS: Record<StorageProviderId, StorageDriver> = {
  r2: new R2StorageDriver(),
  supabase: new SupabaseStorageDriver(),
};

export interface ActiveStorageSetting {
  activeProvider: StorageProviderId;
  updatedAt: string;
}

export async function getActiveStorageSetting(): Promise<Result<ActiveStorageSetting, AppError>> {
  const db = getDb();
  const [row] = await db
    .select({
      activeProvider: storageSettings.activeProvider,
      updatedAt: storageSettings.updatedAt,
    })
    .from(storageSettings)
    .where(eq(storageSettings.id, 1))
    .limit(1);

  if (!row) {
    return err(
      appError(
        ERROR_CODES.STORAGE_PROVIDER_UNCONFIGURED,
        'Storage configuration record (storage_settings id=1) is missing.',
        503,
      ),
    );
  }

  return ok({
    activeProvider: row.activeProvider,
    updatedAt: row.updatedAt.toISOString(),
  });
}

export function getStorageDriverById(
  provider: StorageProviderId,
): Result<StorageDriver, AppError> {
  const driver = DRIVERS[provider];
  if (!driver.isConfigured()) {
    const missing = driver.getMissingConfigKeys();
    return err(
      appError(
        ERROR_CODES.STORAGE_PROVIDER_UNCONFIGURED,
        `Storage driver "${provider}" is not configured (missing: ${missing.join(', ')}).`,
        503,
      ),
    );
  }
  return ok(driver);
}

export async function getActiveStorageDriver(): Promise<Result<StorageDriver, AppError>> {
  const settingRes = await getActiveStorageSetting();
  if (!settingRes.ok) return settingRes;
  return getStorageDriverById(settingRes.value.activeProvider);
}

export async function setActiveStorageProvider(
  provider: StorageProviderId,
  adminUserId: string,
): Promise<Result<ActiveStorageSetting, AppError>> {
  const driver = DRIVERS[provider];
  if (!driver.isConfigured()) {
    const missing = driver.getMissingConfigKeys();
    return err(
      appError(
        ERROR_CODES.STORAGE_PROVIDER_UNCONFIGURED,
        `Driver "${provider}" belum dapat diaktifkan karena kredensial server belum lengkap: ${missing.join(', ')}.`,
        422,
        { provider, missingKeys: missing },
      ),
    );
  }

  const db = getDb();
  const now = new Date();
  const [updated] = await db
    .insert(storageSettings)
    .values({
      id: 1,
      activeProvider: provider,
      updatedBy: null,
      updatedByClerkUserId: adminUserId,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: storageSettings.id,
      set: {
        activeProvider: provider,
        updatedBy: null,
        updatedByClerkUserId: adminUserId,
        updatedAt: now,
      },
    })
    .returning({
      activeProvider: storageSettings.activeProvider,
      updatedAt: storageSettings.updatedAt,
    });

  if (!updated) {
    return err(
      appError(ERROR_CODES.INTERNAL_ERROR, 'Failed to update storage configuration.', 500),
    );
  }

  return ok({
    activeProvider: updated.activeProvider,
    updatedAt: updated.updatedAt.toISOString(),
  });
}

export function getStorageProviderStatuses(): StorageProviderStatus[] {
  return STORAGE_PROVIDERS.map((id) => {
    const driver = DRIVERS[id];
    return {
      id,
      configured: driver.isConfigured(),
      missingKeys: driver.getMissingConfigKeys(),
    };
  });
}

export function listConfiguredStorageDrivers(): StorageDriver[] {
  return STORAGE_PROVIDERS.map((id) => DRIVERS[id]).filter((d) => d.isConfigured());
}
