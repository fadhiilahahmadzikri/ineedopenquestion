'use client';

import { useState } from 'react';
import { DownloadIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import type { SupabaseDatabaseQuotaStats } from '@/entities/answer';
import { downloadSessionsBackupZip } from '@/entities/session';
import { ApiHttpError } from '@/shared/api';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Label } from '@/shared/ui/label';
import { Spinner } from '@/shared/ui/spinner';
import { purgeBackedUpSessionsClient } from '../api/archive.client';
import { notifySessionPurgeOutcome } from '../lib/purge-feedback';

interface PurgeBackedUpSessionsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  dbStats: SupabaseDatabaseQuotaStats;
  onPurged: () => Promise<void>;
}

export function PurgeBackedUpSessionsDialog({
  open,
  onOpenChange,
  dbStats,
  onPurged,
}: PurgeBackedUpSessionsDialogProps) {
  const [confirmed, setConfirmed] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function handleOpenChange(nextOpen: boolean) {
    if (submitting || backingUp) return;
    if (!nextOpen) {
      setConfirmed(false);
    }
    onOpenChange(nextOpen);
  }

  async function handleConfirmPurge(withBackup = false) {
    if (!confirmed) {
      toast.error('Centang kotak konfirmasi penghapusan permanen terlebih dahulu.');
      return;
    }

    if (withBackup) {
      setBackingUp(true);
      try {
        await downloadSessionsBackupZip({
          filenamePrefix: `backup-sebelum-purge-${new Date().toISOString().slice(0, 10)}`,
        });
      } catch (err) {
        setBackingUp(false);
        toast.error(
          err instanceof Error
            ? `Gagal menyiapkan backup lokal: ${err.message}`
            : 'Gagal mengunduh file backup sebelum purge.',
        );
        return;
      } finally {
        setBackingUp(false);
      }
    }

    setSubmitting(true);
    try {
      const res = await purgeBackedUpSessionsClient({ confirm: true });
      notifySessionPurgeOutcome(res);
      setConfirmed(false);
      onOpenChange(false);
      await onPurged();
    } catch (error) {
      toast.error(
        error instanceof ApiHttpError ? error.message : 'Gagal melakukan purge sesi ter-backup.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="w-fit min-w-[min(24rem,calc(100vw-2rem))] max-w-[min(34rem,calc(100vw-2rem))] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Purge Sesi &amp; Jawaban Ter-backup</DialogTitle>
          <DialogDescription>
            Hapus permanen {dbStats.purgeableBackedUpSessionsCount} sesi (
            {dbStats.purgeableBackedUpAnswersCount} jawaban,{' '}
            {dbStats.purgeableBackedUpAudioPathsCount} file audio sisa) yang seluruh audionya sudah
            memiliki bukti backup di saluran tujuan.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 text-xs text-muted-foreground">
          <p>
            Responden yang <strong>sedang aktif membuka halaman wawancara</strong> atau audio yang
            belum ter-backup tetap dilindungi dan tidak akan dihapus.
            {dbStats.activeLiveSessionsCount > 0
              ? ` Saat ini ${dbStats.activeLiveSessionsCount} sesi aktif sedang dilindungi.`
              : ''}
          </p>

          <Label
            htmlFor="purge-sessions-confirm"
            className="flex cursor-pointer items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 font-normal text-foreground"
          >
            <Checkbox
              id="purge-sessions-confirm"
              checked={confirmed}
              disabled={submitting}
              onCheckedChange={(checked) => setConfirmed(checked)}
            />
            <span>
              Saya mengerti data sesi dan transkrip yang sudah ter-backup akan dihapus permanen
              dari Supabase Postgres &amp; Storage.
            </span>
          </Label>
        </div>

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={submitting || backingUp}
            onClick={() => handleOpenChange(false)}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!confirmed || submitting || backingUp || dbStats.purgeableBackedUpSessionsCount === 0}
            onClick={() => void handleConfirmPurge(true)}
          >
            {backingUp ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <DownloadIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {backingUp ? 'Membackup...' : 'Backup & Hapus'}
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!confirmed || submitting || backingUp || dbStats.purgeableBackedUpSessionsCount === 0}
            onClick={() => void handleConfirmPurge(false)}
          >
            {submitting ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <Trash2Icon data-icon="inline-start" aria-hidden="true" />
            )}
            Hapus Permanen ({dbStats.purgeableBackedUpSessionsCount} Sesi)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
