'use client';

import { useState } from 'react';
import { HardDriveIcon, ShieldCheckIcon, Trash2Icon } from 'lucide-react';
import { toast } from 'sonner';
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
import { purgeArchivedStorageClient, purgeBackedUpSessionsClient } from '../api/archive.client';
import type { LastCompletedBackupEvent } from '../model/webhook-backup-provider';

interface PostBackupCleanupDialogProps {
  event: LastCompletedBackupEvent | null;
  onDismiss: () => void;
  onCleaned: () => Promise<void>;
}

export function PostBackupCleanupDialog({
  event,
  onDismiss,
  onCleaned,
}: PostBackupCleanupDialogProps) {
  const [confirmPurgeDb, setConfirmPurgeDb] = useState(false);
  const [busyAction, setBusyAction] = useState<'storage' | 'purge' | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function handleClose() {
    if (busyAction !== null) return;
    setConfirmPurgeDb(false);
    setErrorMsg(null);
    onDismiss();
  }

  async function handleClearStorageOnly() {
    setBusyAction('storage');
    setErrorMsg(null);
    try {
      const res = await purgeArchivedStorageClient();
      toast.success(
        `${res.deletedCount} file audio ter-backup dibersihkan dari Supabase Storage. Transkrip tetap aman di database.`,
      );
      await onCleaned();
      setConfirmPurgeDb(false);
      onDismiss();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiHttpError
          ? error.message
          : 'Gagal membersihkan file audio dari Supabase Storage.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  async function handleFullPurge() {
    if (!event || !confirmPurgeDb) return;
    setBusyAction('purge');
    setErrorMsg(null);
    try {
      const res = await purgeBackedUpSessionsClient({
        confirm: true,
        ...(event.linkedInterviewIds.length > 0
          ? { interviewIds: event.linkedInterviewIds }
          : {}),
      });
      toast.success(
        `Berhasil purge ${res.deletedSessions} sesi (${res.deletedAnswers} jawaban, ${res.deletedAudioFiles} file audio) yang sudah ter-backup.`,
      );
      await onCleaned();
      setConfirmPurgeDb(false);
      onDismiss();
    } catch (error) {
      setErrorMsg(
        error instanceof ApiHttpError
          ? error.message
          : 'Gagal melakukan purge sesi ter-backup dari database.',
      );
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <Dialog
      open={event !== null}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) handleClose();
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Backup Selesai — Kelola Penyimpanan Supabase</DialogTitle>
          <DialogDescription>
            {event
              ? `${event.processedFiles} file dari saluran "${event.destinationName}" telah terkirim. Pilih tindakan terhadap data sumber di Supabase.`
              : null}
          </DialogDescription>
        </DialogHeader>

        {errorMsg ? (
          <Alert variant="destructive">
            <AlertDescription>{errorMsg}</AlertDescription>
          </Alert>
        ) : null}

        <div className="space-y-3 text-sm">
          <div className="rounded-lg border border-border/70 bg-muted/30 p-3.5">
            <div className="flex items-start gap-2.5">
              <HardDriveIcon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-medium text-foreground">
                  Kosongkan Audio Storage Saja (Disarankan untuk kuota 1 GB)
                </p>
                <p className="text-xs text-muted-foreground">
                  Menghapus file rekaman di bucket <code>interview-audio</code> yang sudah ter-backup.
                  Data sesi, transkrip, dan hasil Excel/JSON tetap tersimpan di Postgres Database.
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="mt-2"
                  disabled={busyAction !== null}
                  onClick={() => void handleClearStorageOnly()}
                >
                  {busyAction === 'storage' ? <Spinner data-icon="inline-start" /> : null}
                  Kosongkan Audio Storage Saja
                </Button>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3.5">
            <div className="flex items-start gap-2.5">
              <Trash2Icon className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden="true" />
              <div className="space-y-2">
                <div className="space-y-1">
                  <p className="font-medium text-foreground">
                    Purge Penuh Sesi &amp; Jawaban Ter-backup (Bebaskan kuota DB 500 MB)
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Menghapus permanen sesi selesai/berhenti beserta seluruh jawaban &amp; audio yang
                    sudah tercatat ter-backup. Sesi yang masih berlangsung atau audio belum ter-backup
                    tidak pernah disentuh.
                  </p>
                </div>

                <Label
                  htmlFor="post-backup-purge-confirm"
                  className="flex cursor-pointer items-start gap-2 pt-1 text-xs font-normal leading-snug"
                >
                  <Checkbox
                    id="post-backup-purge-confirm"
                    checked={confirmPurgeDb}
                    disabled={busyAction !== null}
                    onCheckedChange={(checked) => setConfirmPurgeDb(checked)}
                  />
                  <span>
                    Saya paham transkrip &amp; sesi yang sudah ter-backup ke arsip akan dihapus
                    permanen dari database Supabase.
                  </span>
                </Label>

                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={!confirmPurgeDb || busyAction !== null}
                  onClick={() => void handleFullPurge()}
                >
                  {busyAction === 'purge' ? <Spinner data-icon="inline-start" /> : null}
                  Purge Sesi &amp; Jawaban Ter-backup
                </Button>
              </div>
            </div>
          </div>

          <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <ShieldCheckIcon className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
            Paket ZIP yang dikirim ke tujuan sudah memuat Excel, JSON lengkap, dan audio.
          </p>
        </div>

        <DialogFooter>
          <Button type="button" variant="outline" disabled={busyAction !== null} onClick={handleClose}>
            Biarkan Data di Supabase
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
