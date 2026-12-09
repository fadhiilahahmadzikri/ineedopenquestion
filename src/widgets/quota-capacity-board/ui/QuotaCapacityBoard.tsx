'use client';

import { useState } from 'react';
import {
  SupabaseQuotaKpiGrid,
  type AudioStorageStats,
  type QuotaPurgeMenuAction,
  type SupabaseDatabaseQuotaStats,
} from '@/entities/answer';
import { DatabaseInspectorDialog } from '@/features/manage-database';
import { StorageDriverObjectsDialog } from '@/features/manage-storage-objects';
import type { StorageProviderId } from '@/shared/api';

interface QuotaCapacityBoardProps {
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
  activeProvider?: StorageProviderId;
  storagePurge?: QuotaPurgeMenuAction;
  databasePurge?: QuotaPurgeMenuAction;
  showTableBreakdown?: boolean;
  isPlatformAdmin?: boolean;
  onDataMutated?: () => void | Promise<void>;
}

/**
 * Composes capacity KPI cards with interactive per-driver object explorer
 * and live PostgreSQL CRUD modals (restricted to Master Platform Admins).
 */
export function QuotaCapacityBoard({
  stats,
  dbStats,
  activeProvider,
  storagePurge,
  databasePurge,
  showTableBreakdown = true,
  isPlatformAdmin = true,
  onDataMutated,
}: QuotaCapacityBoardProps) {
  const [activeStorageProvider, setActiveStorageProvider] = useState<StorageProviderId | null>(
    null,
  );
  const [dbInspectorOpen, setDbInspectorOpen] = useState(false);

  const selectedProviderBytes =
    activeStorageProvider === 'r2'
      ? stats.byProvider.r2.totalBytes
      : activeStorageProvider === 'supabase'
        ? stats.byProvider.supabase.totalBytes
        : 0;

  return (
    <>
      <SupabaseQuotaKpiGrid
        stats={stats}
        dbStats={dbStats}
        activeProvider={activeProvider}
        storagePurge={storagePurge}
        databasePurge={databasePurge}
        showTableBreakdown={showTableBreakdown && isPlatformAdmin}
        onInspectDetail={
          isPlatformAdmin
            ? (kind) => {
                if (kind === 'database') {
                  setDbInspectorOpen(true);
                  return;
                }
                setActiveStorageProvider(kind);
              }
            : undefined
        }
      />

      {isPlatformAdmin ? (
        <>
          <StorageDriverObjectsDialog
            provider={activeStorageProvider}
            activeProvider={activeProvider}
            usedBytes={selectedProviderBytes}
            onOpenChange={(open) => {
              if (!open) setActiveStorageProvider(null);
            }}
            onMutated={onDataMutated}
          />

          <DatabaseInspectorDialog
            open={dbInspectorOpen}
            dbStats={dbStats}
            onOpenChange={setDbInspectorOpen}
            onMutated={onDataMutated}
          />
        </>
      ) : null}
    </>
  );
}
