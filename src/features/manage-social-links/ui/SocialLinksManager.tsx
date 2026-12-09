'use client';

import { useState } from 'react';
import { PlusIcon, Share2Icon } from 'lucide-react';
import { toast } from 'sonner';
import type { SocialLinkRecord } from '@/entities/social-link';
import { ApiHttpError } from '@/shared/api';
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
import { deleteSocialLinkClient, updateSocialLinkClient } from '../api/social-links.client';
import { SocialLinkRow } from './SocialLinkRow';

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
  const [busyId, setBusyId] = useState<string | null>(null);

  async function handleToggle(item: SocialLinkRecord, nextEnabled: boolean) {
    setBusyId(item.id);
    try {
      await updateSocialLinkClient(item.id, { isEnabled: nextEnabled });
      toast.success(
        nextEnabled ? `Tautan "${item.title}" diaktifkan.` : `Tautan "${item.title}" disembunyikan.`,
      );
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal memperbarui status.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleMove(index: number, direction: 'up' | 'down') {
    const current = items[index];
    const swapIdx = direction === 'up' ? index - 1 : index + 1;
    const neighbor = items[swapIdx];
    if (!current || !neighbor) return;

    setBusyId(current.id);
    try {
      const targetOrder =
        current.sortOrder === neighbor.sortOrder
          ? direction === 'up'
            ? Math.max(0, neighbor.sortOrder - 1)
            : neighbor.sortOrder + 1
          : neighbor.sortOrder;
      const neighborOrder = current.sortOrder === neighbor.sortOrder ? neighbor.sortOrder + 1 : current.sortOrder;

      await Promise.all([
        updateSocialLinkClient(current.id, { sortOrder: targetOrder }),
        updateSocialLinkClient(neighbor.id, { sortOrder: neighborOrder }),
      ]);
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal mengubah urutan tautan.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(item: SocialLinkRecord) {
    setBusyId(item.id);
    try {
      await deleteSocialLinkClient(item.id);
      toast.success(`Tautan "${item.title}" dihapus.`);
      await onRefresh();
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal menghapus tautan.');
    } finally {
      setBusyId(null);
    }
  }

  if (items.length === 0) {
    return (
      <div className="rounded-2xl border border-border/60 bg-card">
        <Empty className="py-12">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Share2Icon aria-hidden="true" />
            </EmptyMedia>
            <EmptyTitle>Belum ada link sosial media</EmptyTitle>
            <EmptyDescription>
              Tambahkan Instagram, YouTube, TikTok, X, GitHub, Discord, atau tautan web kustom
              untuk ditampilkan di halaman selesai narasumber.
            </EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button type="button" variant="outline" size="sm" onClick={onOpenAdd}>
              <PlusIcon data-icon="inline-start" aria-hidden="true" />
              Tambah Link Pertama
            </Button>
          </EmptyContent>
        </Empty>
      </div>
    );
  }

  return (
    <GroupedList>
      {items.map((item, idx) => (
        <SocialLinkRow
          key={item.id}
          item={item}
          isFirst={idx === 0}
          isLast={idx === items.length - 1}
          busy={busyId === item.id}
          onToggleEnabled={(checked) => void handleToggle(item, checked)}
          onMove={(dir) => void handleMove(idx, dir)}
          onEdit={() => onEdit(item)}
          onDelete={() => void handleDelete(item)}
        />
      ))}
    </GroupedList>
  );
}
