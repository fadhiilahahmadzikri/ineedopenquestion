'use client';

import type { ReactNode } from 'react';
import { BackupConnectorsSection, type ArchiveOverviewData } from '@/features/archive-audio';
import type { TenantSttConnectorsOverview } from '@/shared/lib/stt';
import { SttConnectorsSection } from './SttConnectorsSection';

interface AdminConnectorsConsoleProps {
  initialBackupOverview: ArchiveOverviewData;
  initialSttOverview: TenantSttConnectorsOverview;
  scopedTenantId?: string;
  headerSlot?: ReactNode;
}

export function AdminConnectorsConsole({
  initialBackupOverview,
  initialSttOverview,
  scopedTenantId,
  headerSlot,
}: AdminConnectorsConsoleProps) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6">
      <div className="space-y-1">
        {headerSlot ?? <h1 className="text-xl font-semibold tracking-tight">Konektor</h1>}
        <p className="text-sm text-muted-foreground">
          Kelola saluran pengiriman backup arsip serta konektor transkrip AI untuk organisasi ini.
        </p>
      </div>

      <BackupConnectorsSection
        initialOverview={initialBackupOverview}
        scopedTenantId={scopedTenantId}
      />

      <SttConnectorsSection
        initialOverview={initialSttOverview}
        scopedTenantId={scopedTenantId}
      />
    </div>
  );
}
