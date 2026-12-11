'use client';

import { useEffect, useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ApiHttpError } from '@/shared/api';
import { ADMIN_TABLE_DEFAULT_PAGE_SIZE } from '@/shared/config';
import { useClientPagination } from '@/shared/lib/hooks';
import { Button } from '@/shared/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import { GroupedList } from '@/shared/ui/grouped-list';
import { DataTablePagination } from '@/shared/ui/pagination';
import { TableCard } from '@/shared/ui/table';
import {
  deleteDestinationClient,
  testDestinationClient,
  toggleDestinationClient,
  toggleInterviewDestinationClient,
  type ArchiveOverviewData,
} from '../api/archive.client';
import type { MaskedDestination } from '../model/types';
import { useWebhookBackup } from '../model/webhook-backup-provider';
import { DestinationRow } from './DestinationRow';

interface DestinationManagerProps {
  destinations: MaskedDestination[];
  interviews?: ArchiveOverviewData['interviews'];
  interviewLinks?: ArchiveOverviewData['interviewLinks'];
  pendingCounts?: ArchiveOverviewData['pendingCounts'];
  onOpenAddModal: () => void;
  onRefresh: () => Promise<void>;
}

export function DestinationManager({
  destinations,
  interviews = [],
  interviewLinks = [],
  pendingCounts = {},
  onOpenAddModal,
  onRefresh,
}: DestinationManagerProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const {
    jobsByDestinationId,
    startDestinationBackup,
    cancelDestinationBackup,
    registerRefreshCallback,
  } = useWebhookBackup();

  useEffect(() => registerRefreshCallback(onRefresh), [onRefresh, registerRefreshCallback]);

  async function handleToggle(dest: MaskedDestination, nextEnabled: boolean) {
    if (busyId) return;
    setBusyId(dest.id);
    try {
      await toggleDestinationClient(dest.id, nextEnabled);
      toast.success(nextEnabled ? `Saluran "${dest.name}" diaktifkan.` : `Saluran "${dest.name}" dinonaktifkan.`);
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal memperbarui status.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleInterviewLink(
    destId: string,
    interviewId: string,
    isActive: boolean,
  ) {
    if (busyId) return;
    setBusyId(destId);
    try {
      await toggleInterviewDestinationClient(interviewId, destId, isActive);
      await onRefresh();
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError
          ? error.message
          : 'Gagal mengubah hubungan webhook dengan wawancara.',
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleTest(dest: MaskedDestination) {
    if (busyId) return;
    setBusyId(dest.id);
    try {
      await testDestinationClient(dest.id);
      toast.success(`Pesan uji berhasil dikirim ke "${dest.name}".`);
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError ? error.message : `Coba kirim ke "${dest.name}" gagal.`,
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(dest: MaskedDestination) {
    if (busyId) return;
    setBusyId(dest.id);
    try {
      await deleteDestinationClient(dest.id);
      toast.success(`Saluran "${dest.name}" dihapus.`);
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal menghapus saluran.');
    } finally {
      setBusyId(null);
    }
  }

  const pagination = useClientPagination(destinations, {
    pageSize: ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  });

  if (destinations.length === 0) {
    return (
      <TableCard>
        <div className="rounded-xl bg-card ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
          <Empty className="py-12">
            <EmptyHeader>
              <EmptyMedia variant="emblem" />
              <EmptyTitle>Belum ada saluran terhubung</EmptyTitle>
              <EmptyDescription>
                Sambungkan Discord, Bot Telegram, atau Webhook HTTP agar arsip rekaman terkirim
                otomatis.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                type="button"
                variant="outline"
                size="default"
                className="max-md:min-h-11"
                onClick={onOpenAddModal}
              >
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                Tambah Saluran Pertama
              </Button>
            </EmptyContent>
          </Empty>
        </div>
      </TableCard>
    );
  }

  return (
    <TableCard>
      <GroupedList className="rounded-none bg-transparent p-0 ring-0 shadow-none">
        {pagination.visibleItems.map((dest) => {
          const linkedInterviewIds = interviewLinks
            .filter((link) => link.destinationId === dest.id && link.isActive)
            .map((link) => link.interviewId);

          return (
            <DestinationRow
              key={dest.id}
              destination={dest}
              interviews={interviews}
              interviewLinks={interviewLinks}
              pendingCount={pendingCounts[dest.id]?.files}
              backupJob={jobsByDestinationId[dest.id] ?? null}
              busy={busyId === dest.id}
              onToggleEnabled={(enabled) => void handleToggle(dest, enabled)}
              onToggleInterviewLink={(interviewId, isActive) =>
                void handleToggleInterviewLink(dest.id, interviewId, isActive)
              }
              onTest={() => handleTest(dest)}
              onBackup={() =>
                startDestinationBackup({
                  destinationId: dest.id,
                  destinationName: dest.name,
                  linkedInterviewIds,
                  initialPendingFiles: pendingCounts[dest.id]?.files ?? 0,
                })
              }
              onCancelBackup={() => cancelDestinationBackup(dest.id)}
              onDelete={() => void handleDelete(dest)}
            />
          );
        })}
      </GroupedList>
      <DataTablePagination
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalCount={pagination.totalCount}
        totalPages={pagination.totalPages}
        itemLabel="saluran"
        onPageChange={pagination.setPage}
      />
    </TableCard>
  );
}
