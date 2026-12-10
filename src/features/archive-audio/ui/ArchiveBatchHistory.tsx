'use client';

import { ADMIN_TABLE_DEFAULT_PAGE_SIZE } from '@/shared/config';
import { formatArchiveStatusLabel } from '@/shared/i18n';
import { useClientPagination } from '@/shared/lib/hooks';
import { formatBytes } from '@/shared/lib/utils';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { DataTablePagination } from '@/shared/ui/pagination';
import type { ArchiveBatchSummary } from '../model/types';

function batchDotClass(status: ArchiveBatchSummary['status']): string {
  if (status === 'completed' || status === 'sent') return 'size-1.5 rounded-full bg-emerald-500';
  if (status === 'failed') return 'size-1.5 rounded-full bg-destructive';
  return 'size-1.5 rounded-full bg-amber-400';
}

export function ArchiveBatchHistory({ batches }: { batches: ArchiveBatchSummary[] }) {
  const pagination = useClientPagination(batches, {
    pageSize: ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  });

  if (batches.length === 0) {
    return null;
  }

  return (
    <GroupedSection title={`Riwayat Pengiriman Arsip (${batches.length})`}>
      <GroupedList>
        {pagination.visibleItems.map((b) => (
          <GroupedListItem
            key={b.id}
            className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <span className={batchDotClass(b.status)} aria-hidden="true" />
                  {formatArchiveStatusLabel(b.status)}
                </span>
                <span className="text-xs text-muted-foreground">
                  {new Date(b.createdAt).toLocaleString('id-ID')}
                </span>
              </div>
              {b.errorMessage ? (
                <p className="truncate text-xs text-destructive dark:text-red-300">
                  {b.errorMessage}
                </p>
              ) : null}
            </div>

            <p className="shrink-0 text-xs text-muted-foreground">
              {b.fileCount} file · {formatBytes(b.totalAudioBytes)} · {b.zipPartCount} ZIP ·{' '}
              {b.deletedFromStorage ? 'Storage dibersihkan' : 'Masih di storage'}
            </p>
          </GroupedListItem>
        ))}
      </GroupedList>

      <DataTablePagination
        variant="inline"
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalCount={pagination.totalCount}
        totalPages={pagination.totalPages}
        itemLabel="riwayat"
        onPageChange={pagination.setPage}
      />
    </GroupedSection>
  );
}
