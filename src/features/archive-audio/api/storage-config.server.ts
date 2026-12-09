import 'server-only';
import { z } from 'zod';
import type { AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { ok, type Result } from '@/shared/lib/result';
import {
  storageProviderSchema,
  type StorageProviderId,
  type StorageProviderStatus,
} from '@/shared/api';
import {
  getActiveStorageSetting,
  getStorageProviderStatuses,
  setActiveStorageProvider,
} from '@/shared/api/server';

export const updateStorageConfigSchema = z.strictObject({
  activeProvider: storageProviderSchema,
});

export type UpdateStorageConfigInput = z.infer<typeof updateStorageConfigSchema>;

export interface AdminStorageConfig {
  activeProvider: StorageProviderId;
  updatedAt: string | null;
  configError: string | null;
  providers: StorageProviderStatus[];
}

function buildConfigPayload(
  activeProvider: StorageProviderId,
  updatedAt: string | null,
): AdminStorageConfig {
  const providers = getStorageProviderStatuses();
  const activeStatus = providers.find((p) => p.id === activeProvider);
  const configError =
    activeStatus && !activeStatus.configured
      ? `Driver penyimpanan aktif (${activeStatus.id}) belum lengkap kredensial servernya: ${activeStatus.missingKeys.join(', ')}.`
      : null;

  return {
    activeProvider,
    updatedAt,
    configError,
    providers,
  };
}

export async function getAdminStorageConfigUseCase(): Promise<Result<AdminStorageConfig, AppError>> {
  const settingRes = await getActiveStorageSetting();
  if (!settingRes.ok) {
    return settingRes;
  }

  return ok(buildConfigPayload(settingRes.value.activeProvider, settingRes.value.updatedAt));
}

export async function updateAdminStorageConfigUseCase(
  adminUserId: string,
  input: UpdateStorageConfigInput,
): Promise<Result<AdminStorageConfig, AppError>> {
  const updateRes = await setActiveStorageProvider(input.activeProvider, adminUserId);
  if (!updateRes.ok) {
    return updateRes;
  }

  serverLogger.info('Admin updated active storage provider', {
    adminUserId,
    activeProvider: updateRes.value.activeProvider,
  });

  return ok(buildConfigPayload(updateRes.value.activeProvider, updateRes.value.updatedAt));
}
