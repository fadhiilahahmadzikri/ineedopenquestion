'use client';

import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useAdminLivePresence } from '@/entities/session';
import { ApiHttpError } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { fetchArchiveOverviewClient, type ArchiveOverviewData } from '../api/archive.client';
import type { MaskedDestination } from '../model/types';
import { useWebhookBackup } from '../model/webhook-backup-provider';
import { AddDestinationDialog } from './AddDestinationDialog';
import { DestinationManager } from './DestinationManager';
import { PostBackupCleanupDialog } from './PostBackupCleanupDialog';

export function AdminWebhooksConsole({
  initialOverview,
  scopedTenantId,
  headerSlot,
}: {
  initialOverview: ArchiveOverviewData;
  scopedTenantId?: string;
  headerSlot?: ReactNode;
}) {
  const { lastCompletedBackup, dismissLastCompletedBackup } = useWebhookBackup();
  const { subscribeDbChanges } = useAdminLivePresence();
  const [overview, setOverview] = useState<ArchiveOverviewData>(initialOverview);
  const [addOpen, setAddOpen] = useState(false);
  const [editingDestination, setEditingDestination] = useState<MaskedDestination | null>(null);

  const refreshOverview = useCallback(async () => {
    try {
      const next = await fetchArchiveOverviewClient(scopedTenantId);
      setOverview(next);
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError ? error.message : 'Gagal memuat ulang daftar webhook.',
      );
    }
  }, [scopedTenantId]);

  useEffect(
    () => subscribeDbChanges(() => void refreshOverview()),
    [refreshOverview, subscribeDbChanges],
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const status = params.get('gdrive');
    if (!status) return;

    const remainingParams = new URLSearchParams(window.location.search);
    remainingParams.delete('gdrive');
    remainingParams.delete('name');
    remainingParams.delete('reason');
    const qs = remainingParams.toString();
    const cleanUrl = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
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

  async function handleSaved(message: string) {
    toast.success(message);
    await refreshOverview();
  }

  const readyArchiveCount =
    overview.stats.unarchivedCompletedCount + overview.stats.unarchivedAbandonedCount;
  const totalUnarchivedCount = readyArchiveCount + overview.stats.unarchivedInProgressCount;
  const headerSubtitle =
    totalUnarchivedCount > 0
      ? `${totalUnarchivedCount} file siap di-backup.`
      : overview.destinations.length === 0
        ? 'Belum ada saluran webhook terhubung.'
        : 'Semua rekaman sudah ter-backup.';

  const editingLinkedInterviewIds = useMemo(() => {
    if (!editingDestination) return undefined;
    return new Set(
      overview.interviewLinks
        .filter((link) => link.destinationId === editingDestination.id && link.isActive)
        .map((link) => link.interviewId),
    );
  }, [editingDestination, overview.interviewLinks]);

  const dialogOpen = addOpen || editingDestination !== null;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        {headerSlot ? (
          <div className="min-w-0 flex-1 space-y-1">
            {headerSlot}
            <p className="text-sm text-muted-foreground">{headerSubtitle}</p>
          </div>
        ) : (
          <div className="space-y-1">
            <h1 className="text-xl font-semibold tracking-tight">Integrasi Webhook</h1>
            <p className="text-sm text-muted-foreground">{headerSubtitle}</p>
          </div>
        )}

        <Button
          type="button"
          onClick={() => {
            setEditingDestination(null);
            setAddOpen(true);
          }}
          className="h-10 max-md:h-11 max-md:w-full"
        >
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          Tambah Saluran
        </Button>
      </div>

      <DestinationManager
        destinations={overview.destinations}
        interviewLinks={overview.interviewLinks}
        pendingCounts={overview.pendingCounts}
        onOpenAddModal={() => {
          setEditingDestination(null);
          setAddOpen(true);
        }}
        onEditDestination={(dest) => {
          setAddOpen(false);
          setEditingDestination(dest);
        }}
        onRefresh={refreshOverview}
      />

      <AddDestinationDialog
        open={dialogOpen}
        tenantId={scopedTenantId}
        editingDestination={editingDestination}
        interviews={overview.interviews}
        initialLinkedInterviewIds={editingLinkedInterviewIds}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) {
            setAddOpen(false);
            setEditingDestination(null);
          }
        }}
        onSaved={handleSaved}
      />

      <PostBackupCleanupDialog
        event={lastCompletedBackup}
        onDismiss={dismissLastCompletedBackup}
        onCleaned={refreshOverview}
      />
    </div>
  );
}
