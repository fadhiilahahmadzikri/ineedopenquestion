'use client';

import { useState, type ReactElement } from 'react';
import { useRouter } from 'next/navigation';
import {
  FileArchiveIcon,
  FileJsonIcon,
  FileSpreadsheetIcon,
  MoreVerticalIcon,
  Trash2Icon,
} from 'lucide-react';
import { toast } from 'sonner';
import { API_ROUTES, PAGE_ROUTES } from '@/shared/config';
import { downloadSessionsBackupZip, type ExportFormat } from '@/entities/session';
import { Button } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { useExportJobs } from '../model/export-jobs-provider';

interface SessionActionsMenuProps {
  sessionId: string;
  interviewSlug?: string;
  respondentName?: string | null;
  trigger?: ReactElement;
}

export function SessionActionsMenu({
  sessionId,
  interviewSlug,
  respondentName,
  trigger,
}: SessionActionsMenuProps) {
  const router = useRouter();
  const { startExportJob } = useExportJobs();
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const labelTarget = respondentName?.trim() || interviewSlug || sessionId.slice(0, 8);
  const filenamePrefix = `jawaban-${interviewSlug ?? 'sesi'}-${sessionId.slice(0, 8)}`;

  function handleExport(format: ExportFormat) {
    startExportJob({
      format,
      title: `Ekspor ${labelTarget}`,
      sessionId,
      filenamePrefix,
    });
  }

  async function handleDelete(withBackup = false) {
    if (withBackup) {
      setBackingUp(true);
      try {
        const res = await downloadSessionsBackupZip({
          sessionId,
          filenamePrefix: `backup-${filenamePrefix}`,
        });
        if (!res.downloaded) {
          toast.info('Sesi belum memiliki jawaban untuk dibackup; melanjutkan penghapusan...');
        }
      } catch (err) {
        setBackingUp(false);
        toast.error(
          err instanceof Error
            ? `Gagal membuat backup: ${err.message}`
            : 'Gagal mengunduh backup sebelum penghapusan.',
        );
        return;
      } finally {
        setBackingUp(false);
      }
    }

    setDeleting(true);
    try {
      const res = await fetch(API_ROUTES.ADMIN_SESSION_DELETE(sessionId), {
        method: 'DELETE',
      });
      if (res.ok) {
        setConfirmOpen(false);
        toast.success('Sesi jawaban dan rekaman audio berhasil dihapus.');
        router.push(PAGE_ROUTES.ADMIN_SESSIONS);
        router.refresh();
      } else {
        toast.error('Gagal menghapus sesi jawaban.');
      }
    } catch {
      toast.error('Gagal menghapus sesi jawaban.');
    } finally {
      setDeleting(false);
    }
  }

  return (
    <>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger
            render={
              <DropdownMenuTrigger
                render={
                  trigger ?? (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="max-md:size-11 md:size-9"
                      aria-label="Menu aksi sesi"
                    />
                  )
                }
              />
            }
          >
            <MoreVerticalIcon className="size-4" aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent>Aksi lainnya</TooltipContent>
        </Tooltip>

        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem onClick={() => handleExport('xlsx')}>
            <FileSpreadsheetIcon aria-hidden="true" />
            Unduh Excel (.xlsx)
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => handleExport('json')}>
            <FileJsonIcon aria-hidden="true" />
            Unduh JSON (.json)
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => handleExport('zip')}>
            <FileArchiveIcon aria-hidden="true" />
            Unduh Semua (.zip)
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            variant="destructive"
            disabled={deleting}
            onClick={() => setConfirmOpen(true)}
          >
            <Trash2Icon aria-hidden="true" />
            Hapus sesi &amp; audio
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ConfirmActionDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        title="Hapus sesi jawaban dan audio secara permanen?"
        description="Tindakan ini menghapus seluruh rekaman suara, foto selfie, serta catatan transkrip untuk sesi ini dari server dan tidak dapat dibatalkan. Anda dapat mengunduh backup lengkap (.zip) sebelum penghapusan."
        confirmLabel="Hapus Permanen"
        pendingLabel="Menghapus..."
        variant="destructive"
        pending={deleting}
        backupAction={{
          label: 'Backup & Hapus',
          pendingLabel: 'Membackup...',
          pending: backingUp,
          onConfirmWithBackup: () => handleDelete(true),
        }}
        onConfirm={() => handleDelete(false)}
      />
    </>
  );
}
