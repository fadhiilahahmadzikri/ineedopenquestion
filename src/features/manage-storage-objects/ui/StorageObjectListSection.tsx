'use client';

import {
  DownloadIcon,
  FileAudioIcon,
  ImageIcon,
  PencilIcon,
  PlayIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import { ADMIN_TABLE_DEFAULT_PAGE_SIZE } from '@/shared/config';
import { useClientPagination } from '@/shared/lib/hooks';
import { formatBytes } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/shared/ui/empty';
import { DataTablePagination } from '@/shared/ui/pagination';
import { ShimmerImage } from '@/shared/ui/shimmer-image';
import { TableSkeleton } from '@/shared/ui/table-skeleton';
import {
  Table,
  TableActionsCell,
  TableActionsHead,
  TableBody,
  TableCard,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import type { DriverObjectItem, DriverObjectsListResponse } from '../api/contracts';

export function buildStorageObjectId(item: Pick<DriverObjectItem, 'kind' | 'key'>): string {
  return `${item.kind}:${item.key}`;
}

interface StorageObjectListSectionProps {
  providerLabel: string;
  loading: boolean;
  loadError: string | null;
  data: DriverObjectsListResponse | null;
  allItemsCount: number;
  filteredItems: DriverObjectItem[];
  selectedSet: ReadonlySet<string>;
  allFilteredSelected: boolean;
  previewItem: DriverObjectItem | null;
  onRetry: () => void;
  onClosePreview: () => void;
  onToggleAll: (checked: boolean) => void;
  onToggleItem: (item: DriverObjectItem, checked: boolean) => void;
  onPreview: (item: DriverObjectItem) => void;
  onEdit: (item: DriverObjectItem) => void;
  onDelete: (item: DriverObjectItem) => void;
}

export function StorageObjectListSection({
  providerLabel,
  loading,
  loadError,
  data,
  allItemsCount,
  filteredItems,
  selectedSet,
  allFilteredSelected,
  previewItem,
  onRetry,
  onClosePreview,
  onToggleAll,
  onToggleItem,
  onPreview,
  onEdit,
  onDelete,
}: StorageObjectListSectionProps) {
  const pagination = useClientPagination(filteredItems, {
    pageSize: ADMIN_TABLE_DEFAULT_PAGE_SIZE,
  });

  return (
    <>
      {previewItem ? (
        <div className="flex flex-col gap-2 border-b border-border/60 bg-surface-tray px-4 py-3 sm:px-5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-medium text-foreground">
              Pratinjau: {previewItem.key}
            </p>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Tutup pratinjau"
              onClick={onClosePreview}
            >
              <XIcon className="size-3.5" />
            </Button>
          </div>
          {previewItem.kind === 'audio' ? (
            <audio controls autoPlay src={previewItem.previewUrl} className="w-full" />
          ) : (
            <ShimmerImage
              src={previewItem.previewUrl}
              alt={previewItem.key}
              aspectRatio={4 / 3}
              className="max-h-56 w-72 max-w-full self-start rounded-lg border border-border/60 bg-muted/60"
              imgClassName="object-contain"
              errorLabel="Pratinjau gambar gagal dimuat."
            />
          )}
        </div>
      ) : null}

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3 sm:px-5">
        {data?.bucketErrors.audio ? (
          <Alert variant="destructive" className="mb-3">
            <AlertDescription className="text-xs">
              Bucket Audio: {data.bucketErrors.audio}
            </AlertDescription>
          </Alert>
        ) : null}
        {data?.bucketErrors.image ? (
          <Alert variant="destructive" className="mb-3">
            <AlertDescription className="text-xs">
              Bucket Gambar: {data.bucketErrors.image}
            </AlertDescription>
          </Alert>
        ) : null}

        {loading ? (
          <TableSkeleton
            columns={5}
            rows={5}
            ariaLabel={`Memuat daftar objek dari ${providerLabel}`}
          />
        ) : loadError ? (
          <Alert variant="destructive">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span>{loadError}</span>
              <Button type="button" size="sm" variant="outline" onClick={onRetry}>
                Coba Lagi
              </Button>
            </AlertDescription>
          </Alert>
        ) : filteredItems.length === 0 ? (
          <Empty className="py-10">
            <EmptyHeader>
              <EmptyMedia variant="emblem" emblemSize="md" />
              <EmptyTitle>
                {allItemsCount === 0
                  ? `Belum ada file tersimpan di ${providerLabel}`
                  : 'Tidak ada file yang cocok'}
              </EmptyTitle>
              <EmptyDescription>
                {allItemsCount === 0
                  ? 'Unggah file audio atau gambar melalui tombol Unggah File di atas.'
                  : 'Ubah filter jenis media atau kata kunci pencarian.'}
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <TableCard>
            <Table>
              <TableHeader>
              <TableRow>
                <TableHead className="w-10">
                  <Checkbox
                    checked={allFilteredSelected}
                    onCheckedChange={(checked) => onToggleAll(Boolean(checked))}
                    aria-label="Pilih semua file yang tampil"
                  />
                </TableHead>
                <TableHead>File</TableHead>
                <TableHead className="w-24">Jenis</TableHead>
                <TableHead className="w-24">Ukuran</TableHead>
                <TableHead className="w-36">Diubah</TableHead>
                <TableActionsHead>
                  <span>Aksi</span>
                </TableActionsHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {pagination.visibleItems.map((item) => {
                const id = buildStorageObjectId(item);
                const checked = selectedSet.has(id);
                return (
                  <TableRow key={id} data-state={checked ? 'selected' : undefined}>
                    <TableCell>
                      <Checkbox
                        checked={checked}
                        onCheckedChange={(next) => onToggleItem(item, Boolean(next))}
                        aria-label={`Pilih ${item.key}`}
                      />
                    </TableCell>
                    <TableCell className="w-[42%] max-w-[240px] min-w-[190px] whitespace-normal sm:max-w-[320px]">
                      <div className="min-w-0 max-w-full space-y-1.5 overflow-hidden">
                        <p className="truncate text-xs font-medium text-foreground" title={item.key}>
                          {item.key}
                        </p>
                        {item.dbRef ? (
                          <div className="flex min-w-0 max-w-full items-center gap-1.5 overflow-hidden">
                            <Badge variant="secondary" className="shrink-0 text-[11px]">
                              {item.dbRef.entity === 'answer' ? 'Jawaban' : 'Selfie'}
                            </Badge>
                            <span
                              className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground"
                              title={item.dbRef.interviewTitle}
                            >
                              {item.dbRef.interviewTitle}
                            </span>
                            {item.dbRef.archivedAt ? (
                              <Badge variant="outline" className="shrink-0 text-[11px]">
                                Diarsipkan
                              </Badge>
                            ) : null}
                          </div>
                        ) : (
                          <Badge variant="outline" className="text-[11px]">
                            Manual
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                        {item.kind === 'audio' ? (
                          <FileAudioIcon className="size-3.5 shrink-0" aria-hidden="true" />
                        ) : (
                          <ImageIcon className="size-3.5 shrink-0" aria-hidden="true" />
                        )}
                        {item.kind === 'audio' ? 'Audio' : 'Gambar'}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap tabular-nums">
                      {formatBytes(item.sizeBytes)}
                    </TableCell>
                    <TableCell className="text-xs whitespace-nowrap tabular-nums text-muted-foreground">
                      {new Date(item.lastModifiedAt).toLocaleString('id-ID')}
                    </TableCell>
                    <TableActionsCell>
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="max-md:size-10 md:size-8"
                          aria-label={`Pratinjau ${item.key}`}
                          onClick={() => onPreview(item)}
                        >
                          <PlayIcon className="size-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          render={<a href={item.downloadUrl} download />}
                          nativeButton={false}
                          variant="ghost"
                          size="icon-sm"
                          className="max-md:size-10 md:size-8"
                          aria-label={`Unduh ${item.key}`}
                        >
                          <DownloadIcon className="size-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="max-md:size-10 md:size-8"
                          aria-label={`Edit ${item.key}`}
                          onClick={() => onEdit(item)}
                        >
                          <PencilIcon className="size-3.5" aria-hidden="true" />
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="text-destructive hover:text-destructive max-md:size-10 md:size-8"
                          aria-label={`Hapus ${item.key}`}
                          onClick={() => onDelete(item)}
                        >
                          <Trash2Icon className="size-3.5" aria-hidden="true" />
                        </Button>
                      </div>
                    </TableActionsCell>
                  </TableRow>
                );
              })}
            </TableBody>
            </Table>
            <DataTablePagination
              page={pagination.page}
              pageSize={pagination.pageSize}
              totalCount={pagination.totalCount}
              totalPages={pagination.totalPages}
              itemLabel="file"
              onPageChange={pagination.setPage}
            />
          </TableCard>
        )}
      </div>
    </>
  );
}
