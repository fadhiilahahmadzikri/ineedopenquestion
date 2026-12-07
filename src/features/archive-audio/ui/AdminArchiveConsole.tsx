'use client';

import { useCallback, useState } from 'react';
import { ApiHttpError } from '@/shared/api';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import {
  fetchArchiveOverviewClient,
  purgeArchivedStorageClient,
  type ArchiveOverviewData,
} from '../api/archive.client';
import { ArchiveBatchHistory } from './ArchiveBatchHistory';
import { ArchiveBatchRunner } from './ArchiveBatchRunner';
import { DestinationManager } from './DestinationManager';
import { StorageUsageCard } from './StorageUsageCard';

export function AdminArchiveConsole({
  initialOverview,
}: {
  initialOverview: ArchiveOverviewData;
}) {
  const [overview, setOverview] = useState<ArchiveOverviewData>(initialOverview);
  const [purging, setPurging] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const refreshOverview = useCallback(async () => {
    try {
      const next = await fetchArchiveOverviewClient();
      setOverview(next);
      setErrorMsg(null);
    } catch (error) {
      setErrorMsg(
        error instanceof ApiHttpError ? error.message : 'Gagal memuat ulang ringkasan arsip.',
      );
    }
  }, []);

  async function handlePurgeArchived() {
    setPurging(true);
    setErrorMsg(null);
    try {
      await purgeArchivedStorageClient();
      await refreshOverview();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiHttpError
          ? error.message
          : 'Gagal menghapus file yang sudah terarsipkan.',
      );
    } finally {
      setPurging(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Audio Archive &amp; Webhooks</h1>
        <p className="text-sm text-muted-foreground">
          Kirim batch arsip audio (.zip + transkrip) ke Discord, Telegram, atau Webhook HTTP lain
          dan bersihkan storage Supabase otomatis tanpa menghilangkan transkrip wawancara.
        </p>
      </div>

      {errorMsg ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      <StorageUsageCard
        stats={overview.stats}
        purging={purging}
        onPurgeAlreadyArchived={() => void handlePurgeArchived()}
      />

      <DestinationManager destinations={overview.destinations} onRefresh={refreshOverview} />

      <ArchiveBatchRunner
        stats={overview.stats}
        interviews={overview.interviews}
        destinations={overview.destinations}
        onBatchFinished={refreshOverview}
      />

      <ArchiveBatchHistory batches={overview.batches} />
    </div>
  );
}
