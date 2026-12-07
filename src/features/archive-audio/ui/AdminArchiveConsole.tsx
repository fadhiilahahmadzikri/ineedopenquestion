'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import {
  fetchArchiveOverviewClient,
  purgeArchivedStorageClient,
  type ArchiveOverviewData,
} from '../api/archive.client';
import { ArchiveBatchHistory } from './ArchiveBatchHistory';
import { ArchiveBatchRunner } from './ArchiveBatchRunner';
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

  const hasEnabledDestination = overview.destinations.some((d) => d.isEnabled);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight">Penyimpanan &amp; Arsip Audio</h1>
        <p className="text-sm text-muted-foreground">
          Pantau sisa kapasitas penyimpanan suara dan kirim paket arsip rekaman ke Discord atau
          Telegram tanpa menghapus hasil transkrip teks.
        </p>
      </div>

      {errorMsg ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      {!hasEnabledDestination ? (
        <Alert>
          <AlertDescription>
            Belum ada saluran webhook yang aktif. Tambahkan Discord atau Bot Telegram terlebih dahulu
            di menu{' '}
            <Link href={PAGE_ROUTES.ADMIN_WEBHOOKS} className="font-medium underline underline-offset-4">
              Integrasi Webhook
            </Link>
            .
          </AlertDescription>
        </Alert>
      ) : null}

      <StorageUsageCard
        stats={overview.stats}
        purging={purging}
        onPurgeAlreadyArchived={() => void handlePurgeArchived()}
      />

      <ArchiveBatchRunner
        stats={overview.stats}
        interviews={overview.interviews}
        destinations={overview.destinations}
        interviewLinks={overview.interviewLinks}
        onBatchFinished={refreshOverview}
      />

      <ArchiveBatchHistory batches={overview.batches} />
    </div>
  );
}
