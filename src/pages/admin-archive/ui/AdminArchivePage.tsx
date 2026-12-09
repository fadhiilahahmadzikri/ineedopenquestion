import { AdminArchiveConsole } from '@/features/archive-audio';
import {
  getAdminStorageConfigUseCase,
  getArchiveOverviewUseCase,
} from '@/features/archive-audio/server';

export async function AdminArchivePage() {
  const [overview, storageConfigRes] = await Promise.all([
    getArchiveOverviewUseCase(),
    getAdminStorageConfigUseCase(),
  ]);

  return (
    <AdminArchiveConsole
      initialOverview={overview}
      initialStorageConfig={storageConfigRes.ok ? storageConfigRes.value : null}
      initialStorageError={storageConfigRes.ok ? null : storageConfigRes.error.message}
    />
  );
}
