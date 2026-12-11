'use client';

import { useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { SocialLinkRecord } from '@/entities/social-link';
import { ApiHttpError } from '@/shared/api';
import { ADMIN_TABLE_DEFAULT_PAGE_SIZE } from '@/shared/config';
import { useClientPagination, type ReorderEventMeta } from '@/shared/lib/hooks';
import { Button } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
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
import { SortableListContainer } from '@/shared/ui/sortable-list';
import { TableCard } from '@/shared/ui/table';
import { deleteSocialLinkClient, updateSocialLinkClient } from '../api/social-links.client';
import { SocialLinkRow, type SocialRowActionKind } from './SocialLinkRow';

type PendingSocialOperation =
  | {
      kind: 'reorder';
      movedTitle: string;
      nextItems: SocialLinkRecord[];
      changed: SocialLinkRecord[];
      activeId: string;
    }
  | {
      kind: 'toggle';
      item: SocialLinkRecord;
      nextEnabled: boolean;
    };

interface SocialLinksManagerProps {
  items: SocialLinkRecord[];
  onOpenAdd: () => void;
  onEdit: (item: SocialLinkRecord) => void;
  onReorderOptimistic?: (nextItems: SocialLinkRecord[]) => void;
  onRefresh: () => Promise<void>;
}

export function SocialLinksManager({
  items,
  onOpenAdd,
  onEdit,
  onReorderOptimistic,
  onRefresh,
}: SocialLinksManagerProps) {
  const [busyAction, setBusyAction] = useState<{
    id: string;
    kind: SocialRowActionKind;
  } | null>(null);
  const [pendingOp, setPendingOp] = useState<PendingSocialOperation | null>(null);

  const pagination = useClientPagination(items, {
    pageSize: ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  });

  function requestToggle(item: SocialLinkRecord, nextEnabled: boolean) {
    if (busyAction) return;
    setPendingOp({ kind: 'toggle', item, nextEnabled });
  }

  function requestReorder(nextVisible: SocialLinkRecord[], meta: ReorderEventMeta) {
    if (busyAction) return;
    const nextFull = [...items];
    for (let i = 0; i < nextVisible.length; i++) {
      nextFull[pagination.startIndex + i] = nextVisible[i]!;
    }
    const normalized = nextFull.map((entry, idx) => ({ ...entry, sortOrder: idx }));
    const prevOrderById = new Map(items.map((entry) => [entry.id, entry.sortOrder]));
    const changed = normalized.filter((entry) => prevOrderById.get(entry.id) !== entry.sortOrder);
    if (changed.length === 0) return;

    const movedTitle =
      normalized.find((entry) => entry.id === meta.activeId)?.title ?? 'tautan';
    setPendingOp({
      kind: 'reorder',
      movedTitle,
      nextItems: normalized,
      changed,
      activeId: meta.activeId,
    });
  }

  async function handleConfirmPendingOp() {
    if (!pendingOp || busyAction) return;

    if (pendingOp.kind === 'toggle') {
      const { item, nextEnabled } = pendingOp;
      setBusyAction({ id: item.id, kind: 'toggle' });
      try {
        await updateSocialLinkClient(item.id, { isEnabled: nextEnabled });
        toast.success(
          nextEnabled
            ? `Tautan "${item.title}" diaktifkan.`
            : `Tautan "${item.title}" disembunyikan.`,
        );
        setPendingOp(null);
        await onRefresh();
      } catch (error) {
        toast.error(error instanceof ApiHttpError ? error.message : 'Gagal memperbarui status.');
      } finally {
        setBusyAction(null);
      }
      return;
    }

    const { nextItems, changed, activeId, movedTitle } = pendingOp;
    onReorderOptimistic?.(nextItems);
    setBusyAction({ id: activeId, kind: 'reorder' });
    try {
      await Promise.all(
        changed.map((entry) => updateSocialLinkClient(entry.id, { sortOrder: entry.sortOrder })),
      );
      toast.success(`Urutan "${movedTitle}" diperbarui.`);
      setPendingOp(null);
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal mengubah urutan tautan.');
      setPendingOp(null);
      await onRefresh();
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

  const reorderDisabled = busyAction !== null || pagination.visibleItems.length <= 1;

  return (
    <>
      <GroupedSection
        title={`Daftar Tautan (${items.length})`}
        description="Seret ikon untuk mengatur urutan, ubah status tampil, atau buka menu opsi."
      >
        <SortableListContainer
          items={pagination.visibleItems}
          getId={(item) => item.id}
          disabled={reorderDisabled}
          onReorder={requestReorder}
        >
          <GroupedList>
            {pagination.visibleItems.map((item) => (
              <SocialLinkRow
                key={item.id}
                item={item}
                reorderDisabled={reorderDisabled}
                busyKind={busyAction?.id === item.id ? busyAction.kind : null}
                globalBusy={busyAction !== null}
                onToggleEnabled={(checked) => requestToggle(item, checked)}
                onEdit={() => onEdit(item)}
                onDelete={() => void handleDelete(item)}
              />
            ))}
          </GroupedList>
        </SortableListContainer>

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

      <ConfirmActionDialog
        open={pendingOp !== null}
        onOpenChange={(nextOpen) => {
          if (busyAction) return;
          if (!nextOpen) setPendingOp(null);
        }}
        title={
          pendingOp?.kind === 'reorder'
            ? 'Simpan perubahan urutan tautan?'
            : pendingOp?.nextEnabled
              ? `Aktifkan tautan "${pendingOp.item.title}"?`
              : pendingOp
                ? `Sembunyikan tautan "${pendingOp.item.title}"?`
                : ''
        }
        description={
          pendingOp?.kind === 'reorder'
            ? `Posisi tautan "${pendingOp.movedTitle}" akan diperbarui beserta ${pendingOp.changed.length} tautan yang bergeser di halaman selesai wawancara.`
            : pendingOp?.nextEnabled
              ? `Tautan "${pendingOp.item.title}" akan ditampilkan di halaman selesai wawancara.`
              : pendingOp
                ? `Tautan "${pendingOp.item.title}" akan disembunyikan dari halaman selesai wawancara.`
                : undefined
        }
        confirmLabel={
          pendingOp?.kind === 'reorder'
            ? 'Simpan Urutan'
            : pendingOp?.nextEnabled
              ? 'Ya, Aktifkan'
              : 'Ya, Sembunyikan'
        }
        pendingLabel={pendingOp?.kind === 'reorder' ? 'Menyimpan urutan...' : 'Memperbarui...'}
        pending={busyAction?.kind === 'reorder' || busyAction?.kind === 'toggle'}
        onConfirm={handleConfirmPendingOp}
      />
    </>
  );
}
