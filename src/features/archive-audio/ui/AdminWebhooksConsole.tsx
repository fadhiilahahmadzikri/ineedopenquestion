'use client';

import { useCallback, useState } from 'react';
import { ApiHttpError } from '@/shared/api';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { fetchArchiveOverviewClient, type ArchiveOverviewData } from '../api/archive.client';
import { DestinationManager } from './DestinationManager';

export function AdminWebhooksConsole({
  initialOverview,
}: {
  initialOverview: ArchiveOverviewData;
}) {
  const [overview, setOverview] = useState<ArchiveOverviewData>(initialOverview);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const refreshOverview = useCallback(async () => {
    try {
      const next = await fetchArchiveOverviewClient();
      setOverview(next);
      setErrorMsg(null);
    } catch (error) {
      setErrorMsg(
        error instanceof ApiHttpError ? error.message : 'Gagal memuat ulang daftar webhook.',
      );
    }
  }, []);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Integrasi Webhook</h1>
        <p className="text-sm text-muted-foreground">
          Hubungkan satu atau banyak saluran Discord, Telegram, maupun Webhook Custom lalu atur
          wawancara mana saja yang memakainya.
        </p>
      </div>

      {errorMsg ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      <DestinationManager
        destinations={overview.destinations}
        interviews={overview.interviews}
        interviewLinks={overview.interviewLinks}
        onRefresh={refreshOverview}
      />
    </div>
  );
}
