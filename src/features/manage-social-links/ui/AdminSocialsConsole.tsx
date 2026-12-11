'use client';

import { useCallback, useState } from 'react';
import { PlusIcon, RefreshCwIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { SocialLinkRecord } from '@/entities/social-link';
import { ApiHttpError } from '@/shared/api';
import { useIsMobile } from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { SnackBar, SnackBarAction, SnackBarDivider } from '@/shared/ui/snack-bar';
import { fetchSocialLinksClient } from '../api/social-links.client';
import { SocialLinkFormDialog } from './SocialLinkFormDialog';
import { SocialLinksManager } from './SocialLinksManager';

export function AdminSocialsConsole({
  initialItems,
}: {
  initialItems: SocialLinkRecord[];
}) {
  const isMobile = useIsMobile();
  const [items, setItems] = useState<SocialLinkRecord[]>(initialItems);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SocialLinkRecord | null>(null);
  const [syncing, setSyncing] = useState(false);

  const refreshItems = useCallback(async () => {
    setSyncing(true);
    try {
      const next = await fetchSocialLinksClient();
      setItems(next);
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError ? error.message : 'Gagal memuat ulang daftar sosmed.',
      );
    } finally {
      setSyncing(false);
    }
  }, []);

  const nextSortOrder =
    items.length === 0 ? 0 : Math.max(...items.map((entry) => entry.sortOrder)) + 1;

  const openCreateModal = () => {
    setEditingItem(null);
    setDialogOpen(true);
  };

  return (
    <div className={cn('mx-auto flex w-full max-w-6xl flex-col gap-6 pt-4 md:pt-6', isMobile && 'pb-24')}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Link Sosial Media</h1>
          <p className="text-sm text-muted-foreground">
            Tambahkan tautan sosial media atau situs web bebas (gaya Linktree) yang akan muncul
            di halaman selesai wawancara.
          </p>
        </div>

        {!isMobile ? (
          <Button type="button" onClick={openCreateModal} className="h-10">
            <PlusIcon data-icon="inline-start" aria-hidden="true" />
            Tambah Sosmed
          </Button>
        ) : null}
      </div>

      <SocialLinksManager
        items={items}
        onOpenAdd={openCreateModal}
        onEdit={(item) => {
          setEditingItem(item);
          setDialogOpen(true);
        }}
        onReorderOptimistic={setItems}
        onRefresh={refreshItems}
      />

      {isMobile ? (
        <SnackBar visibility="mobile" aria-label="Tindakan tautan sosial media">
          <SnackBarAction
            variant="secondary"
            disabled={syncing}
            onClick={() => void refreshItems()}
            aria-label={syncing ? 'Memuat ulang daftar sosmed...' : 'Muat ulang daftar sosmed'}
          >
            <RefreshCwIcon
              className={syncing ? 'motion-safe:animate-spin' : undefined}
              aria-hidden="true"
            />
          </SnackBarAction>
          <SnackBarDivider />
          <SnackBarAction variant="primary" fill onClick={openCreateModal}>
            <PlusIcon aria-hidden="true" />
            <span>Tambah Sosmed</span>
          </SnackBarAction>
        </SnackBar>
      ) : null}

      {dialogOpen ? (
        <SocialLinkFormDialog
          key={editingItem?.id ?? 'new'}
          open={dialogOpen}
          editingItem={editingItem}
          nextSortOrder={nextSortOrder}
          onOpenChange={(open) => {
            setDialogOpen(open);
            if (!open) setEditingItem(null);
          }}
          onSaved={async (message) => {
            toast.success(message);
            await refreshItems();
          }}
        />
      ) : null}
    </div>
  );
}
