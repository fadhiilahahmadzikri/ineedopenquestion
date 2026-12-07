'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { useAdminLivePresence } from '@/entities/session';
import { ApiHttpError } from '@/shared/api';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import {
  fetchArchiveOverviewClient,
  purgeArchivedStorageClient,
  type ArchiveOverviewData,
} from '../api/archive.client';
import { notifyStoragePurgeOutcome } from '../lib/purge-feedback';
import { ArchiveBatchDialog } from './ArchiveBatchDialog';
import { ArchiveBatchHistory } from './ArchiveBatchHistory';
import { ArchiveMergeDialog } from './ArchiveMergeDialog';
import { PurgeBackedUpSessionsDialog } from './PurgeBackedUpSessionsDialog';
import { StorageUsageCard } from './StorageUsageCard';

export function AdminArchiveConsole({
  initialOverview,
}: {
  initialOverview: ArchiveOverviewData;
}) {
  const { subscribeDbChanges } = useAdminLivePresence();
  const [overview, setOverview] = useState<ArchiveOverviewData>(initialOverview);
  const [archiveModalOpen, setArchiveModalOpen] = useState(false);
  const [mergeModalOpen, setMergeModalOpen] = useState(false);
  const [purgeSessionsModalOpen, setPurgeSessionsModalOpen] = useState(false);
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

  useEffect(
    () => subscribeDbChanges(() => void refreshOverview()),
    [refreshOverview, subscribeDbChanges],
  );

  async function handlePurgeArchived() {
    setPurging(true);
    setErrorMsg(null);
    try {
      const res = await purgeArchivedStorageClient();
      notifyStoragePurgeOutcome(res);
      await refreshOverview();
    } catch (error) {
      const message =
        error instanceof ApiHttpError
          ? error.message
          : 'Gagal menghapus file yang sudah terarsipkan.';
      setErrorMsg(message);
      toast.error(message);
    } finally {
      setPurging(false);
    }
  }

  const hasEnabledDestination = overview.destinations.some((d) => d.isEnabled);

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="space-y-1">
        <h1 className="text-xl font-semibold tracking-tight">Penyimpanan &amp; Arsip Audio</h1>
        <p className="text-sm text-muted-foreground">
          Pantau kapasitas penyimpanan suara dan kirim paket arsip ke webhook tujuan.
        </p>
      </div>

      {errorMsg ? (
        <Alert variant="destructive">
          <AlertDescription>{errorMsg}</AlertDescription>
        </Alert>
      ) : null}

      <StorageUsageCard
        stats={overview.stats}
        dbStats={overview.dbStats}
        hasEnabledDestination={hasEnabledDestination}
        purging={purging}
        onOpenArchiveModal={() => setArchiveModalOpen(true)}
        onPurgeAlreadyArchived={() => void handlePurgeArchived()}
        onOpenPurgeSessions={() => setPurgeSessionsModalOpen(true)}
        onOpenMergeModal={() => setMergeModalOpen(true)}
      />

      {overview.batches.length > 0 ? <ArchiveBatchHistory batches={overview.batches} /> : null}

      <ArchiveBatchDialog
        open={archiveModalOpen}
        onOpenChange={setArchiveModalOpen}
        stats={overview.stats}
        interviews={overview.interviews}
        destinations={overview.destinations}
        interviewLinks={overview.interviewLinks}
        onBatchFinished={refreshOverview}
      />

      <PurgeBackedUpSessionsDialog
        open={purgeSessionsModalOpen}
        onOpenChange={setPurgeSessionsModalOpen}
        dbStats={overview.dbStats}
        onPurged={refreshOverview}
      />

      <ArchiveMergeDialog open={mergeModalOpen} onOpenChange={setMergeModalOpen} />
    </div>
  );
}
