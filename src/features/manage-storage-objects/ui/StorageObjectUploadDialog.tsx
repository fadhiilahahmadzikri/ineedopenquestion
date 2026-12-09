'use client';

import { useState, type FormEvent } from 'react';
import { UploadIcon } from 'lucide-react';
import { toast } from 'sonner';
import { ApiHttpError, type StorageMediaKind, type StorageProviderId } from '@/shared/api';
import {
  ALLOWED_AUDIO_BASE_MIMES,
  ALLOWED_IMAGE_MIMES,
  AUDIO_MAX_BYTES,
  SELFIE_MAX_BYTES,
} from '@/shared/config';
import { formatBytes } from '@/shared/lib/utils';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Spinner } from '@/shared/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { UnsavedChangesIndicator } from '@/shared/ui/unsaved-changes-indicator';
import type { DriverObjectItem } from '../api/contracts';
import {
  renameStorageDriverObjectClient,
  uploadStorageDriverObjectClient,
} from '../api/storage-objects.client';

interface UploadNewDialogProps {
  provider: StorageProviderId;
  providerLabel: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void | Promise<void>;
}

const ACCEPT_BY_KIND: Record<StorageMediaKind, string> = {
  audio: ALLOWED_AUDIO_BASE_MIMES.join(','),
  image: ALLOWED_IMAGE_MIMES.join(','),
};

export function StorageObjectUploadDialog({
  provider,
  providerLabel,
  open,
  onOpenChange,
  onSuccess,
}: UploadNewDialogProps) {
  const [kind, setKind] = useState<StorageMediaKind>('audio');
  const [targetKey, setTargetKey] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxBytes = kind === 'audio' ? AUDIO_MAX_BYTES : SELFIE_MAX_BYTES;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setError('Pilih file yang ingin diunggah terlebih dahulu.');
      return;
    }
    if (file.size > maxBytes) {
      setError(`Ukuran file (${formatBytes(file.size)}) melebihi batas ${formatBytes(maxBytes)}.`);
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await uploadStorageDriverObjectClient({
        provider,
        kind,
        file,
        targetKey: targetKey.trim() || undefined,
        overwrite: false,
      });
      toast.success(`File berhasil diunggah ke "${res.key}".`);
      setFile(null);
      setTargetKey('');
      onOpenChange(false);
      await onSuccess();
    } catch (err) {
      setError(err instanceof ApiHttpError ? err.message : 'Gagal mengunggah file ke bucket.');
    } finally {
      setSubmitting(false);
    }
  }

  const uploadUnsavedCount = (file ? 1 : 0) + (targetKey.trim() ? 1 : 0);

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (submitting) return;
        if (!next) {
          setError(null);
          setFile(null);
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Unggah File Baru ke {providerLabel}</DialogTitle>
            <DialogDescription>
              Tambahkan file audio atau gambar ke bucket {providerLabel} langsung dari dashboard.
            </DialogDescription>
          </DialogHeader>

          {error ? (
            <Alert variant="destructive">
              <AlertDescription className="text-xs">{error}</AlertDescription>
            </Alert>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="storage-upload-kind">Jenis Bucket Media</Label>
            <Select
              value={kind}
              onValueChange={(v) => {
                if (v === 'audio' || v === 'image') {
                  setKind(v);
                  setFile(null);
                  setError(null);
                }
              }}
            >
              <SelectTrigger id="storage-upload-kind" className="w-full">
                <SelectValue>{kind === 'audio' ? 'Audio' : 'Gambar (Selfie)'}</SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="audio">Audio (maks {formatBytes(AUDIO_MAX_BYTES)})</SelectItem>
                <SelectItem value="image">Gambar / Selfie (maks {formatBytes(SELFIE_MAX_BYTES)})</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="storage-upload-file">Pilih File</Label>
            <Input
              id="storage-upload-file"
              type="file"
              accept={ACCEPT_BY_KIND[kind]}
              onChange={(e) => {
                const picked = e.target.files?.[0] ?? null;
                setFile(picked);
                setError(null);
              }}
            />
            {file ? (
              <p className="font-mono text-xs text-muted-foreground">
                {file.name} ({formatBytes(file.size)})
              </p>
            ) : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="storage-upload-key">Path Key Tujuan (opsional)</Label>
            <Input
              id="storage-upload-key"
              value={targetKey}
              onChange={(e) => setTargetKey(e.target.value)}
              placeholder="Kosongkan untuk path otomatis admin-manual/..."
              className="font-mono text-xs"
            />
          </div>

          <DialogFooter className="items-center">
            <UnsavedChangesIndicator count={uploadUnsavedCount} className="sm:mr-auto" />
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting || !file}>
              {submitting ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <UploadIcon data-icon="inline-start" aria-hidden="true" />
              )}
              Unggah Sekarang
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

interface EditObjectDialogProps {
  item: DriverObjectItem | null;
  providerLabel: string;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void | Promise<void>;
}

export function StorageObjectEditDialog({
  item,
  providerLabel,
  onOpenChange,
  onSuccess,
}: EditObjectDialogProps) {
  const [mode, setMode] = useState<'rename' | 'replace'>('replace');
  const [newKey, setNewKey] = useState(item?.key ?? '');
  const [replacementFile, setReplacementFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isOpen = item !== null;
  const maxBytes = item?.kind === 'image' ? SELFIE_MAX_BYTES : AUDIO_MAX_BYTES;
  const editUnsavedCount =
    item === null
      ? 0
      : mode === 'replace'
        ? replacementFile
          ? 1
          : 0
        : newKey.trim() && newKey.trim() !== item.key
          ? 1
          : 0;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!item) return;

    setSubmitting(true);
    setError(null);
    try {
      if (mode === 'rename') {
        const trimmed = newKey.trim() || item.key;
        const res = await renameStorageDriverObjectClient({
          provider: item.provider,
          kind: item.kind,
          key: item.key,
          newKey: trimmed,
        });
        toast.success(
          res.updatedDbCount > 0
            ? `Path diubah menjadi "${res.key}" dan ${res.updatedDbCount} referensi DB diperbarui.`
            : `Path objek diubah menjadi "${res.key}".`,
        );
      } else {
        if (!replacementFile) {
          setError('Pilih file pengganti terlebih dahulu.');
          setSubmitting(false);
          return;
        }
        if (replacementFile.size > maxBytes) {
          setError(
            `Ukuran file (${formatBytes(replacementFile.size)}) melebihi batas ${formatBytes(maxBytes)}.`,
          );
          setSubmitting(false);
          return;
        }
        const res = await uploadStorageDriverObjectClient({
          provider: item.provider,
          kind: item.kind,
          file: replacementFile,
          targetKey: item.key,
          overwrite: true,
        });
        toast.success(
          res.updatedDbCount > 0
            ? `Isi file diganti dan metadata ${res.updatedDbCount} record DB disinkronkan.`
            : 'Isi file di bucket berhasil diganti.',
        );
      }
      setReplacementFile(null);
      setNewKey('');
      onOpenChange(false);
      await onSuccess();
    } catch (err) {
      setError(err instanceof ApiHttpError ? err.message : 'Gagal memperbarui objek storage.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog
      open={isOpen}
      onOpenChange={(next) => {
        if (submitting) return;
        if (!next) {
          setError(null);
          setReplacementFile(null);
          setNewKey('');
        }
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <DialogHeader>
            <DialogTitle>Edit Objek di {providerLabel}</DialogTitle>
            <DialogDescription className="break-all font-mono text-xs">
              {item?.key}
            </DialogDescription>
          </DialogHeader>

          {error ? (
            <Alert variant="destructive">
              <AlertDescription className="text-xs">{error}</AlertDescription>
            </Alert>
          ) : null}

          <Tabs
            value={mode}
            onValueChange={(v) => {
              if (v === 'rename' || v === 'replace') {
                setMode(v);
                setError(null);
                if (v === 'rename' && item && !newKey) {
                  setNewKey(item.key);
                }
              }
            }}
          >
            <TabsList className="w-full">
              <TabsTrigger value="replace">Ganti Isi File</TabsTrigger>
              <TabsTrigger value="rename">Ubah Path Key</TabsTrigger>
            </TabsList>

            <TabsContent value="replace" className="space-y-2 pt-3">
              <Label htmlFor="storage-replace-file">File Pengganti (maks {formatBytes(maxBytes)})</Label>
              <Input
                id="storage-replace-file"
                type="file"
                accept={item ? ACCEPT_BY_KIND[item.kind] : undefined}
                onChange={(e) => {
                  setReplacementFile(e.target.files?.[0] ?? null);
                  setError(null);
                }}
              />
              <p className="text-xs text-muted-foreground">
                Menimpa objek pada key yang sama dan memperbarui metadata DB jika terhubung.
              </p>
            </TabsContent>

            <TabsContent value="rename" className="space-y-2 pt-3">
              <Label htmlFor="storage-rename-key">Path Key Baru</Label>
              <Input
                id="storage-rename-key"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder={item?.key}
                className="font-mono text-xs"
              />
              <p className="text-xs text-muted-foreground">
                Menyalin objek ke path baru, memperbarui pointer DB terkait, lalu menghapus key lama.
              </p>
            </TabsContent>
          </Tabs>

          <DialogFooter className="items-center">
            <UnsavedChangesIndicator count={editUnsavedCount} className="sm:mr-auto" />
            <Button
              type="button"
              variant="outline"
              disabled={submitting}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={submitting}>
              {submitting ? <Spinner data-icon="inline-start" /> : null}
              Simpan Perubahan
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
