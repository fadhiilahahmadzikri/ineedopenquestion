'use client';

import { SystemMonitorConsole, type SystemMonitorOverview } from '@/features/system-monitor';
import { QuotaCapacityBoard } from '@/widgets/quota-capacity-board';

export function AdminSystemClient({
  initialOverview,
}: {
  initialOverview: SystemMonitorOverview;
}) {
  return (
    <SystemMonitorConsole
      initialOverview={initialOverview}
      renderQuotaSection={({ storage, database, onRefresh }) => (
        <QuotaCapacityBoard
          stats={storage}
          dbStats={database}
          isPlatformAdmin
          onDataMutated={onRefresh}
        />
      )}
    />
  );
}
