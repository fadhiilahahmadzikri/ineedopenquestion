'use client';

import { useState } from 'react';
import { Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
import type { SupabaseDatabaseQuotaStats } from '@/entities/answer';
import { ApiHttpError } from '@/shared/api';
import { Alert, AlertDescription } from '@/shared/ui/alert';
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
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function handleOpenChange(nextOpen: boolean) {
    if (submitting) return;
    if (!nextOpen) {
      setConfirmed(false);
      setErrorMsg(null);
    }
    onOpenChange(nextOpen);
  }

  async function handleConfirmPurge() {
    if (!confirmed) return;
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await purgeBackedUpSessionsClient({ confirm: true });
      toast.success(
        `${res.deletedSessions} sesi ter-backup (${res.deletedAnswers} jawaban, ${res.deletedAudioFiles} file audio) berhasil dihapus dari Supabase.`,
      );
      setConfirmed(false);
      onOpenChange(false);
      await onPurged();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiHttpError ? error.message : 'Gagal melakukan purge sesi ter-backup.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Purge Sesi &amp; Jawaban Ter-backup</DialogTitle>
          <DialogDescription>
            Hapus permanen {dbStats.purgeableBackedUpSessionsCount} sesi (
            {dbStats.purgeableBackedUpAnswersCount} jawaban,{' '}
            {dbStats.purgeableBackedUpAudioPathsCount} file audio sisa) yang seluruh audionya sudah
            memiliki bukti backup di saluran tujuan.
          </DialogDescription>
        </DialogHeader>

        {errorMsg ? (
          <Alert variant="destructive">
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-3 text-xs text-muted-foreground">
          <p>
            Sesi yang berstatus <strong>sedang berlangsung</strong> atau memiliki audio yang belum
            di-backup tidak akan dihapus. Pastikan file Excel/JSON atau paket ZIP hasil backup sudah
            tersimpan dengan aman di Google Drive, Telegram, Discord, atau komputer Anda.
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
            disabled={submitting}
            onClick={() => handleOpenChange(false)}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="destructive"
            disabled={!confirmed || submitting || dbStats.purgeableBackedUpSessionsCount === 0}
            onClick={() => void handleConfirmPurge()}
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
