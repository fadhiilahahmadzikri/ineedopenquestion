'use client';

import { useCallback, useState } from 'react';
import { PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { SocialLinkRecord } from '@/entities/social-link';
import { ApiHttpError } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { fetchSocialLinksClient } from '../api/social-links.client';
import { SocialLinkFormDialog } from './SocialLinkFormDialog';
import { SocialLinksManager } from './SocialLinksManager';

export function AdminSocialsConsole({
  initialItems,
}: {
  initialItems: SocialLinkRecord[];
}) {
  const [items, setItems] = useState<SocialLinkRecord[]>(initialItems);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<SocialLinkRecord | null>(null);

  const refreshItems = useCallback(async () => {
    try {
      const next = await fetchSocialLinksClient();
      setItems(next);
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError ? error.message : 'Gagal memuat ulang daftar sosmed.',
      );
    }
  }, []);

  const nextSortOrder =
    items.length === 0 ? 0 : Math.max(...items.map((entry) => entry.sortOrder)) + 1;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 pt-4 md:pt-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-xl font-semibold tracking-tight">Link Sosial Media</h1>
          <p className="text-sm text-muted-foreground">
            Tambahkan tautan sosial media atau situs web bebas (gaya Linktree) yang akan muncul
            di halaman selesai wawancara.
          </p>
        </div>

        <Button
          type="button"
          onClick={() => {
            setEditingItem(null);
            setDialogOpen(true);
          }}
          className="h-10 max-md:h-11 max-md:w-full"
        >
          <PlusIcon data-icon="inline-start" aria-hidden="true" />
          Tambah Sosmed
        </Button>
      </div>

      <SocialLinksManager
        items={items}
        onOpenAdd={() => {
          setEditingItem(null);
          setDialogOpen(true);
        }}
        onEdit={(item) => {
          setEditingItem(item);
          setDialogOpen(true);
        }}
        onRefresh={refreshItems}
      />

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
