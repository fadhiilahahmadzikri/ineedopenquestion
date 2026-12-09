'use client';

import {
  AdminArchiveConsole,
  type AdminStorageConfigDto,
  type ArchiveOverviewData,
} from '@/features/archive-audio';
import { QuotaCapacityBoard } from '@/widgets/quota-capacity-board';

export function AdminArchiveClient({
  initialOverview,
  initialStorageConfig,
  initialStorageError = null,
  isPlatformAdmin = false,
}: {
  initialOverview: ArchiveOverviewData;
  initialStorageConfig: AdminStorageConfigDto | null;
  initialStorageError?: string | null;
  isPlatformAdmin?: boolean;
}) {
  return (
    <AdminArchiveConsole
      initialOverview={initialOverview}
      initialStorageConfig={initialStorageConfig}
      initialStorageError={initialStorageError}
      isPlatformAdmin={isPlatformAdmin}
      renderQuotaSection={({
        stats,
        dbStats,
        activeProvider,
        storagePurge,
        databasePurge,
        onRefresh,
      }) => (
        <QuotaCapacityBoard
          stats={stats}
          dbStats={dbStats}
          activeProvider={activeProvider}
          storagePurge={storagePurge}
          databasePurge={databasePurge}
          isPlatformAdmin={isPlatformAdmin}
          onDataMutated={onRefresh}
        />
      )}
    />
  );
}
