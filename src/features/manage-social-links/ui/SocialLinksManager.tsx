'use client';

import { useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { SocialLinkRecord } from '@/entities/social-link';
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
import { GroupedList, GroupedSection } from '@/shared/ui/grouped-list';
import { DataTablePagination } from '@/shared/ui/pagination';
import { TableCard } from '@/shared/ui/table';
import { deleteSocialLinkClient, updateSocialLinkClient } from '../api/social-links.client';
import { SocialLinkRow, type SocialRowActionKind } from './SocialLinkRow';

interface SocialLinksManagerProps {
  items: SocialLinkRecord[];
  onOpenAdd: () => void;
  onEdit: (item: SocialLinkRecord) => void;
  onRefresh: () => Promise<void>;
}

export function SocialLinksManager({
  items,
  onOpenAdd,
  onEdit,
  onRefresh,
}: SocialLinksManagerProps) {
  const [busyAction, setBusyAction] = useState<{
    id: string;
    kind: SocialRowActionKind;
  } | null>(null);

  async function handleToggle(item: SocialLinkRecord, nextEnabled: boolean) {
    if (busyAction) return;
    setBusyAction({ id: item.id, kind: 'toggle' });
    try {
      await updateSocialLinkClient(item.id, { isEnabled: nextEnabled });
      toast.success(
        nextEnabled ? `Tautan "${item.title}" diaktifkan.` : `Tautan "${item.title}" disembunyikan.`,
      );
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal memperbarui status.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleMove(index: number, direction: 'up' | 'down') {
    if (busyAction) return;
    const current = items[index];
    const swapIdx = direction === 'up' ? index - 1 : index + 1;
    const neighbor = items[swapIdx];
    if (!current || !neighbor) return;

    setBusyAction({ id: current.id, kind: direction });
    try {
      const targetOrder =
        current.sortOrder === neighbor.sortOrder
          ? direction === 'up'
            ? Math.max(0, neighbor.sortOrder - 1)
            : neighbor.sortOrder + 1
          : neighbor.sortOrder;
      const neighborOrder =
        current.sortOrder === neighbor.sortOrder ? neighbor.sortOrder + 1 : current.sortOrder;

      await Promise.all([
        updateSocialLinkClient(current.id, { sortOrder: targetOrder }),
        updateSocialLinkClient(neighbor.id, { sortOrder: neighborOrder }),
      ]);
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal mengubah urutan tautan.');
    } finally {
      setBusyAction(null);
    }
  }

  async function handleDelete(item: SocialLinkRecord) {
    if (busyAction) return;
    setBusyAction({ id: item.id, kind: 'delete' });
    try {
      await deleteSocialLinkClient(item.id);
      toast.success(`Tautan "${item.title}" dihapus.`);
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal menghapus tautan.');
    } finally {
      setBusyAction(null);
    }
  }

  const pagination = useClientPagination(items, {
    pageSize: ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  });

  if (items.length === 0) {
    return (
      <TableCard>
        <div className="rounded-xl bg-card ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
          <Empty className="py-12">
            <EmptyHeader>
              <EmptyMedia variant="emblem" />
              <EmptyTitle>Belum ada link sosial media</EmptyTitle>
              <EmptyDescription>
                Tambahkan Instagram, YouTube, TikTok, X, GitHub, Discord, atau tautan web kustom
                untuk ditampilkan di halaman selesai narasumber.
              </EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button
                type="button"
                variant="outline"
                size="default"
                className="max-md:min-h-11"
                onClick={onOpenAdd}
              >
                <PlusIcon data-icon="inline-start" aria-hidden="true" />
                Tambah Link Pertama
              </Button>
            </EmptyContent>
          </Empty>
        </div>
      </TableCard>
    );
  }

  return (
    <GroupedSection
      title={`Daftar Tautan (${items.length})`}
      description="Atur urutan, status tampil, atau ubah detail masing-masing tautan."
    >
      <GroupedList>
        {pagination.visibleItems.map((item, localIdx) => {
          const globalIdx = pagination.startIndex + localIdx;
          return (
            <SocialLinkRow
              key={item.id}
              item={item}
              isFirst={globalIdx === 0}
              isLast={globalIdx === items.length - 1}
              busyKind={busyAction?.id === item.id ? busyAction.kind : null}
              globalBusy={busyAction !== null}
              onToggleEnabled={(checked) => void handleToggle(item, checked)}
              onMove={(dir) => void handleMove(globalIdx, dir)}
              onEdit={() => onEdit(item)}
              onDelete={() => void handleDelete(item)}
            />
          );
        })}
      </GroupedList>

      <DataTablePagination
        variant="inline"
        page={pagination.page}
        pageSize={pagination.pageSize}
        totalCount={pagination.totalCount}
        totalPages={pagination.totalPages}
        itemLabel="tautan"
        onPageChange={pagination.setPage}
      />
    </GroupedSection>
  );
}
