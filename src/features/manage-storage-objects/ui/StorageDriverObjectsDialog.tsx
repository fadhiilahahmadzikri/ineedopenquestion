'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCwIcon, SearchIcon, Trash2Icon, UploadIcon } from 'lucide-react';
import { toast } from 'sonner';
import type {
  QuotaMediaCategoryPurgeTarget,
  StorageProviderQuotaSummary,
} from '@/entities/answer';
import { ApiHttpError, type StorageMediaKind, type StorageProviderId } from '@/shared/api';
import { ARCHIVE_LIMITS } from '@/shared/config';
import { compressFilesToZipBlob, formatBytes, triggerBlobDownload } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Progress } from '@/shared/ui/progress';
import { Tabs, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import type { DriverObjectItem, DriverObjectsListResponse } from '../api/contracts';
import {
  fetchStorageDriverObjectsClient,
  purgeStorageDriverObjectsClient,
} from '../api/storage-objects.client';
import {
  buildStorageObjectId,
  StorageObjectListSection,
} from './StorageObjectListSection';
import { StorageMediaCategorySummary } from './StorageMediaCategorySummary';
import { StorageObjectEditDialog, StorageObjectUploadDialog } from './StorageObjectUploadDialog';

type KindFilter = 'all' | StorageMediaKind;

interface StorageDriverObjectsDialogProps {
  provider: StorageProviderId | null;
  activeProvider?: StorageProviderId;
  usedBytes: number;
  providerStats?: StorageProviderQuotaSummary;
  purgingMediaKey?: string | null;
  refreshKey?: number;
  onPurgeCategory?: (target: QuotaMediaCategoryPurgeTarget) => void;
  onOpenChange: (open: boolean) => void;
  onMutated?: () => void | Promise<void>;
}

const PROVIDER_LABELS: Record<StorageProviderId, string> = {
  r2: 'Cloudflare R2 Storage',
  supabase: 'Supabase Storage',
};

export function StorageDriverObjectsDialog({
  provider,
  activeProvider,
  usedBytes,
  providerStats,
  purgingMediaKey = null,
  refreshKey = 0,
  onPurgeCategory,
  onOpenChange,
  onMutated,
}: StorageDriverObjectsDialogProps) {
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [data, setData] = useState<DriverObjectsListResponse | null>(null);
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [previewItem, setPreviewItem] = useState<DriverObjectItem | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [editItem, setEditItem] = useState<DriverObjectItem | null>(null);
  const [purgeTargets, setPurgeTargets] = useState<DriverObjectItem[] | null>(null);
  const [backingUp, setBackingUp] = useState(false);
  const [purging, setPurging] = useState(false);

  const reloadObjects = useCallback(async (targetProvider: StorageProviderId) => {
    setRefreshing(true);
    setLoadError(null);
    try {
      const res = await fetchStorageDriverObjectsClient(targetProvider);
      setData(res);
      setSelectedIds([]);
    } catch (err) {
      setLoadError(
        err instanceof ApiHttpError
          ? err.message
          : 'Gagal memuat daftar file dari bucket storage.',
      );
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!provider) return undefined;
    let cancelled = false;
    void fetchStorageDriverObjectsClient(provider)
      .then((res) => {
        if (!cancelled) {
          setData(res);
          setSelectedIds([]);
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(
            err instanceof ApiHttpError
              ? err.message
              : 'Gagal memuat daftar file dari bucket storage.',
          );
        }
      });
    return () => {
      cancelled = true;
    };
  }, [provider, refreshKey]);

  const loading = refreshing || Boolean(provider && data?.provider !== provider && !loadError);

  function handleDialogOpenChange(nextOpen: boolean) {
    if (!nextOpen) {
      setData(null);
      setSelectedIds([]);
      setPreviewItem(null);
      setSearchQuery('');
      setKindFilter('all');
      setLoadError(null);
    }
    onOpenChange(nextOpen);
  }

  const allItems = useMemo(() => (data?.provider === provider ? data.items : []), [data, provider]);
  const audioItems = useMemo(() => allItems.filter((i) => i.kind === 'audio'), [allItems]);
  const imageItems = useMemo(() => allItems.filter((i) => i.kind === 'image'), [allItems]);
  const audioCount = audioItems.length;
  const imageCount = imageItems.length;
  const audioBytes = useMemo(
    () => audioItems.reduce((sum, item) => sum + item.sizeBytes, 0),
    [audioItems],
  );
  const imageBytes = useMemo(
    () => imageItems.reduce((sum, item) => sum + item.sizeBytes, 0),
    [imageItems],
  );
  const orphanCount = useMemo(() => allItems.filter((i) => i.dbRef === null).length, [allItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allItems.filter((item) => {
      if (kindFilter !== 'all' && item.kind !== kindFilter) return false;
      if (!q) return true;
      return (
        item.key.toLowerCase().includes(q) ||
        (item.dbRef?.interviewTitle.toLowerCase().includes(q) ?? false) ||
        (item.dbRef?.sessionId.toLowerCase().includes(q) ?? false)
      );
    });
  }, [allItems, kindFilter, searchQuery]);

  const selectedSet = useMemo(() => new Set(selectedIds), [selectedIds]);
  const selectedItems = useMemo(
    () => allItems.filter((item) => selectedSet.has(buildStorageObjectId(item))),
    [allItems, selectedSet],
  );
  const allFilteredSelected =
    filteredItems.length > 0 && filteredItems.every((i) => selectedSet.has(buildStorageObjectId(i)));

  function toggleItem(item: DriverObjectItem, checked: boolean) {
    const id = buildStorageObjectId(item);
    setSelectedIds((prev) =>
      checked ? [...new Set([...prev, id])] : prev.filter((x) => x !== id),
    );
  }

  function toggleAllFiltered(checked: boolean) {
    const visibleIds = filteredItems.map(buildStorageObjectId);
    if (checked) {
      setSelectedIds((prev) => [...new Set([...prev, ...visibleIds])]);
    } else {
      const visibleSet = new Set(visibleIds);
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    }
  }

  async function handleConfirmPurge(withBackup = false) {
    if (!provider || !purgeTargets || purgeTargets.length === 0) return;

    if (withBackup) {
      setBackingUp(true);
      try {
        if (purgeTargets.length === 1) {
          const item = purgeTargets[0]!;
          const res = await fetch(item.downloadUrl, { credentials: 'same-origin' });
          if (!res.ok) {
            throw new Error(`HTTP ${res.status} saat mengunduh ${item.key}`);
          }
          const blob = await res.blob();
          const filename = item.key.split('/').pop() || `${item.kind}-backup`;
          triggerBlobDownload(blob, filename);
        } else {
          const zipEntries: Record<string, [Uint8Array, { level: 0 }]> = {};
          for (const item of purgeTargets) {
            const res = await fetch(item.downloadUrl, { credentials: 'same-origin' });
            if (!res.ok) {
              throw new Error(`HTTP ${res.status} saat mengunduh ${item.key}`);
            }
            const bytes = new Uint8Array(await res.arrayBuffer());
            zipEntries[`${item.kind}/${item.key}`] = [bytes, { level: 0 }];
          }
          const zipBlob = await compressFilesToZipBlob(zipEntries);
          triggerBlobDownload(
            zipBlob,
            `backup-${provider}-storage-${purgeTargets.length}-files.zip`,
          );
        }
      } catch (err) {
        setBackingUp(false);
        toast.error(
          err instanceof Error ? `Gagal membackup file storage: ${err.message}` : 'Gagal membackup file storage.',
        );
        return;
      } finally {
        setBackingUp(false);
      }
    }

    setPurging(true);
    try {
      const res = await purgeStorageDriverObjectsClient({
        provider,
        items: purgeTargets.map((t) => ({ kind: t.kind, key: t.key })),
      });
      const totalDbUnlinked = res.unlinkedAnswersCount + res.unlinkedSessionsCount;
      toast.success(
        totalDbUnlinked > 0
          ? `${res.deletedCount} file dihapus permanen dan ${totalDbUnlinked} tautan media DB dilepas.`
          : `${res.deletedCount} file berhasil dihapus permanen dari bucket.`,
      );
      if (
        previewItem &&
        purgeTargets.some((t) => buildStorageObjectId(t) === buildStorageObjectId(previewItem))
      ) {
        setPreviewItem(null);
      }
      setPurgeTargets(null);
      await reloadObjects(provider);
      await onMutated?.();
    } catch (err) {
      toast.error(err instanceof ApiHttpError ? err.message : 'Gagal menghapus file permanen.');
    } finally {
      setPurging(false);
    }
  }

  const quotaBytes =
    provider === 'r2'
      ? ARCHIVE_LIMITS.R2_FREE_STORAGE_QUOTA_BYTES
      : ARCHIVE_LIMITS.FREE_STORAGE_QUOTA_BYTES;
  const bucketTotalBytes = useMemo(
    () => allItems.reduce((sum, item) => sum + item.sizeBytes, 0),
    [allItems],
  );
  const displayBytes = allItems.length > 0 ? bucketTotalBytes : usedBytes;
  const pct = Math.min(100, Math.round((displayBytes / quotaBytes) * 1000) / 10);
  const providerLabel = provider ? PROVIDER_LABELS[provider] : '';

  const purgeBytes = useMemo(
    () => (purgeTargets ?? []).reduce((sum, i) => sum + i.sizeBytes, 0),
    [purgeTargets],
  );
  const purgeLinkedCount = useMemo(
    () => (purgeTargets ?? []).filter((i) => i.dbRef !== null).length,
    [purgeTargets],
  );

  return (
    <>
      <Dialog open={provider !== null} onOpenChange={handleDialogOpenChange}>
        <DialogContent flush className="max-h-[90vh] sm:max-w-5xl">
          <DialogHeader className="border-b border-border/60 px-4 py-3.5 pr-12 sm:px-5 sm:py-4">
            <div className="flex flex-wrap items-center gap-2">
              <DialogTitle className="text-base">Kelola File {providerLabel}</DialogTitle>
              {provider && activeProvider === provider ? (
                <Badge className="text-[11px]">Aktif</Badge>
              ) : null}
            </div>
            <DialogDescription>
              {formatBytes(displayBytes)} terpakai dari batas gratis {formatBytes(quotaBytes)} (
              {pct}%) · {allItems.length} objek aktual di bucket ({audioCount} audio, {imageCount}{' '}
              gambar)
            </DialogDescription>
            <Progress
              value={pct}
              className="mt-2"
              aria-label={`Penggunaan ${providerLabel} ${pct}%`}
            />
            {provider ? (
              <StorageMediaCategorySummary
                provider={provider}
                providerLabel={providerLabel}
                bucketAudioCount={audioCount}
                bucketAudioBytes={audioBytes}
                bucketImageCount={imageCount}
                bucketImageBytes={imageBytes}
                providerStats={providerStats}
                purgingMediaKey={purgingMediaKey}
                onPurgeCategory={onPurgeCategory}
              />
            ) : null}
          </DialogHeader>

          <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-border/60 px-4 py-3 sm:px-5">
            <div className="flex flex-wrap items-center gap-2">
              <Tabs
                value={kindFilter}
                onValueChange={(v) => {
                  if (v === 'all' || v === 'audio' || v === 'image') setKindFilter(v);
                }}
              >
                <TabsList>
                  <TabsTrigger value="all">Semua ({allItems.length})</TabsTrigger>
                  <TabsTrigger value="audio">Audio ({audioCount})</TabsTrigger>
                  <TabsTrigger value="image">Gambar ({imageCount})</TabsTrigger>
                </TabsList>
              </Tabs>

              <div className="relative min-w-[200px]">
                <SearchIcon
                  className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                  aria-hidden="true"
                />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari key atau wawancara..."
                  aria-label="Cari file di bucket"
                  className="h-9 pl-8 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {orphanCount > 0 ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="min-h-11 sm:min-h-8"
                  onClick={() =>
                    setSelectedIds(
                      allItems.filter((i) => i.dbRef === null).map(buildStorageObjectId),
                    )
                  }
                >
                  Pilih Yatim ({orphanCount})
                </Button>
              ) : null}

              <Button
                type="button"
                variant="outline"
                size="sm"
                className="min-h-11 sm:min-h-8"
                onClick={() => setUploadOpen(true)}
              >
                <UploadIcon data-icon="inline-start" aria-hidden="true" />
                Unggah File
              </Button>

              <Button
                type="button"
                variant="destructive"
                size="sm"
                className="min-h-11 sm:min-h-8"
                disabled={selectedItems.length === 0}
                onClick={() => setPurgeTargets(selectedItems)}
              >
                <Trash2Icon data-icon="inline-start" aria-hidden="true" />
                Hapus Permanen ({selectedItems.length})
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="max-md:size-11 md:size-8"
                loading={loading}
                disabled={!provider}
                aria-label="Muat ulang daftar file"
                onClick={() => provider && void reloadObjects(provider)}
              >
                <RefreshCwIcon className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>

          <StorageObjectListSection
            providerLabel={providerLabel}
            loading={loading}
            loadError={loadError}
            data={data?.provider === provider ? data : null}
            allItemsCount={allItems.length}
            filteredItems={filteredItems}
            selectedSet={selectedSet}
            allFilteredSelected={allFilteredSelected}
            previewItem={previewItem}
            onRetry={() => provider && void reloadObjects(provider)}
            onClosePreview={() => setPreviewItem(null)}
            onToggleAll={toggleAllFiltered}
            onToggleItem={toggleItem}
            onPreview={setPreviewItem}
            onEdit={setEditItem}
            onDelete={(item) => setPurgeTargets([item])}
          />

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleDialogOpenChange(false)}
            >
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {provider ? (
        <StorageObjectUploadDialog
          provider={provider}
          providerLabel={providerLabel}
          open={uploadOpen}
          onOpenChange={setUploadOpen}
          onSuccess={async () => {
            await reloadObjects(provider);
            await onMutated?.();
          }}
        />
      ) : null}

      <StorageObjectEditDialog
        key={editItem ? `${editItem.kind}:${editItem.key}` : 'edit-none'}
        item={editItem}
        providerLabel={providerLabel}
        onOpenChange={(open) => {
          if (!open) setEditItem(null);
        }}
        onSuccess={async () => {
          if (provider) await reloadObjects(provider);
          await onMutated?.();
        }}
      />

      <ConfirmActionDialog
        open={purgeTargets !== null && purgeTargets.length > 0}
        onOpenChange={(open) => {
          if (!open) setPurgeTargets(null);
        }}
        title={`Hapus permanen ${purgeTargets?.length ?? 0} file dari ${providerLabel}?`}
        description={`Sebanyak ${purgeTargets?.length ?? 0} file (${formatBytes(purgeBytes)}) akan dihapus secara permanen dari object storage dan tidak dapat dikembalikan.`}
        confirmLabel="Hapus Permanen"
        pendingLabel="Menghapus..."
        variant="destructive"
        pending={purging}
        backupAction={{
          label: 'Backup & Hapus',
          pendingLabel: 'Membackup...',
          pending: backingUp,
          onConfirmWithBackup: () => handleConfirmPurge(true),
        }}
        onConfirm={() => handleConfirmPurge(false)}
      >
        {purgeLinkedCount > 0 ? (
          <p className="rounded-md border border-destructive/30 bg-destructive/10 p-2.5 text-xs font-medium text-foreground">
            Peringatan: {purgeLinkedCount} file di antaranya masih terhubung ke record database
            (jawaban/selfie). Tautan media di database akan ikut dilepas agar tidak menimbulkan
            error 404, sedangkan transkrip dan data sesi tetap aman.
          </p>
        ) : null}
      </ConfirmActionDialog>
    </>
  );
}
