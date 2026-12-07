'use client';

import { useCallback, useEffect, useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useAdminLivePresence } from '@/entities/session';
import { ApiHttpError } from '@/shared/api';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { fetchArchiveOverviewClient, type ArchiveOverviewData } from '../api/archive.client';
import { useWebhookBackup } from '../model/webhook-backup-provider';
import { AddDestinationDialog } from './AddDestinationDialog';
import { DestinationManager } from './DestinationManager';
import { PostBackupCleanupDialog } from './PostBackupCleanupDialog';

export function AdminWebhooksConsole({
  initialOverview,
}: {
  initialOverview: ArchiveOverviewData;
}) {
  const { lastCompletedBackup, dismissLastCompletedBackup } = useWebhookBackup();
  const { subscribeDbChanges } = useAdminLivePresence();
  const [overview, setOverview] = useState<ArchiveOverviewData>(initialOverview);
  const [addOpen, setAddOpen] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const refreshOverview = useCallback(async () => {
    try {
      const next = await fetchArchiveOverviewClient();
      setOverview(next);
      setLoadError(null);
    } catch (error) {
      setLoadError(
        error instanceof ApiHttpError ? error.message : 'Gagal memuat ulang daftar webhook.',
      );
    }
  }, []);

  useEffect(
    () => subscribeDbChanges(() => void refreshOverview()),
    [refreshOverview, subscribeDbChanges],
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get('gdrive');
    if (!status) return;

    const cleanUrl = window.location.pathname;
    if (status === 'connected') {
      const label = params.get('name');
      toast.success(
        label
          ? `Google Drive "${label}" berhasil dihubungkan.`
          : 'Google Drive berhasil dihubungkan.',
      );
      window.history.replaceState(null, '', cleanUrl);
    } else if (status === 'error') {
      const reason = params.get('reason') ?? 'Otorisasi Google Drive gagal.';
      toast.error(reason);
      window.history.replaceState(null, '', cleanUrl);
    }
  }, []);

  async function handleCreated(message: string) {
    toast.success(message);
    await refreshOverview();
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Integrasi Webhook</h1>
          <p className="text-sm text-muted-foreground">
            Tambahkan saluran Discord, Bot Telegram, Google Drive, atau HTTP lalu pilih wawancara
            dan klik Backup langsung di baris saluran.
          </p>
        </div>

        <Button type="button" onClick={() => setAddOpen(true)}>
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          Tambah Saluran
        </Button>
      </div>

      {loadError ? (
        <Alert variant="destructive">
          <AlertDescription>{loadError}</AlertDescription>
        </Alert>
      ) : null}

      <DestinationManager
        destinations={overview.destinations}
        interviews={overview.interviews}
        interviewLinks={overview.interviewLinks}
        pendingCounts={overview.pendingCounts}
        onOpenAddModal={() => setAddOpen(true)}
        onRefresh={refreshOverview}
      />

      <AddDestinationDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        onCreated={handleCreated}
      />

      <PostBackupCleanupDialog
        event={lastCompletedBackup}
        onDismiss={dismissLastCompletedBackup}
        onCleaned={refreshOverview}
      />
    </div>
  );
}
