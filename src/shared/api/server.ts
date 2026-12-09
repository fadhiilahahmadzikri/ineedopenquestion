import 'server-only';
export {
  findOrphanObjectsAcrossProviders,
  removeObjectsAcrossProviders,
  type BatchRemoveFailure,
  type BatchRemoveResult,
  type StorageObjectRef,
} from './storage/batch-remove.server';
export {
  probeImageBinary,
  type ProbedImageInfo,
  type SupportedImageMime,
} from './storage/image-probe';
export type {
  HeadObjectResult,
  StorageDriver,
  StoredObjectSummary,
} from './storage/ports';
export { R2StorageDriver } from './storage/r2.driver';
export {
  getActiveStorageDriver,
  getActiveStorageSetting,
  getStorageDriverById,
  getStorageProviderStatuses,
  listConfiguredStorageDrivers,
  setActiveStorageProvider,
  type ActiveStorageSetting,
} from './storage/registry.server';
export { SupabaseStorageDriver } from './storage/supabase.driver';
