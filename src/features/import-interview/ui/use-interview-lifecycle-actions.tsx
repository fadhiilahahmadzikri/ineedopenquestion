'use client';

import { useContext, useState } from 'react';
import { useRouter } from 'next/navigation';
import { QueryClientContext } from '@tanstack/react-query';
import { toast } from 'sonner';
import { downloadSessionsBackupZip } from '@/entities/session';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES, type InterviewVisibility } from '@/shared/config';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  deleteInterviewClient,
  fetchInterviewDefinitionClient,
  updateInterviewStatusClient,
} from '../api/interview.client';
import { archivedInterviewsCountQueryKeys } from '../model/use-archived-interviews-count-query';

interface UseInterviewLifecycleOptions {
  interviewId: string;
  slug: string;
  status: 'draft' | 'published' | 'archived';
  visibility?: InterviewVisibility;
  activeShareCount?: number;
  redirectAfterDelete?: boolean;
}

export function useInterviewLifecycleActions({
  interviewId,
  slug,
  status,
  visibility = 'public',
  activeShareCount = 0,
  redirectAfterDelete = false,
}: UseInterviewLifecycleOptions) {
  const router = useRouter();
  const queryClient = useContext(QueryClientContext);
  const [busy, setBusy] = useState(false);
  const [backingUp, setBackingUp] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyingJson, setCopyingJson] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pendingToggle, setPendingToggle] = useState<boolean | null>(null);

  const isPublished = status === 'published';
  const copyLinkDisabled = visibility === 'private' && activeShareCount === 0;
  const relativeUrl = PAGE_ROUTES.INTERVIEW_LANDING(slug);

  async function handleCopyJson() {
    if (copyingJson) return;
    setCopyingJson(true);
    try {
      const { definition } = await fetchInterviewDefinitionClient(interviewId);
      await navigator.clipboard.writeText(JSON.stringify(definition, null, 2));
      toast.success('Teks JSON wawancara disalin.');
    } catch (err) {
      const msg = err instanceof ApiHttpError ? err.message : 'Gagal menyalin teks JSON.';
      toast.error(msg);
    } finally {
      setCopyingJson(false);
    }
  }

  async function handleCopyLink() {
    if (copyLinkDisabled) {
      toast.error('Tambahkan orang yang boleh mengakses terlebih dahulu.');
      return;
    }
    const fullUrl =
      typeof window !== 'undefined' ? `${window.location.origin}${relativeUrl}` : relativeUrl;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      toast.success('Tautan narasumber disalin.');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Gagal menyalin tautan.');
    }
  }

  async function handleTogglePublish(checked: boolean) {
    setBusy(true);
    try {
      await updateInterviewStatusClient(interviewId, checked ? 'published' : 'archived');
      void queryClient?.invalidateQueries({ queryKey: archivedInterviewsCountQueryKeys.all });
      setPendingToggle(null);
      toast.success(checked ? 'Wawancara diaktifkan kembali.' : 'Wawancara diarsipkan.');
      router.refresh();
    } catch (err) {
      const msg = err instanceof ApiHttpError ? err.message : 'Gagal mengubah status wawancara.';
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(withBackup = false) {
    if (withBackup) {
      setBackingUp(true);
      try {
        await downloadSessionsBackupZip({
          interviewId,
          filenamePrefix: `backup-${slug}`,
          fallbackJsonFilename: `wawancara-${slug}-metadata.json`,
          fallbackData: {
            interviewId,
            slug,
            status,
            backedUpAt: new Date().toISOString(),
          },
        });
      } catch (err) {
        setBackingUp(false);
        toast.error(
          err instanceof Error
            ? `Gagal menyiapkan backup: ${err.message}`
            : 'Gagal mengunduh backup wawancara.',
        );
        return;
      } finally {
        setBackingUp(false);
      }
    }

    setBusy(true);
    try {
      await deleteInterviewClient(interviewId);
      void queryClient?.invalidateQueries({ queryKey: archivedInterviewsCountQueryKeys.all });
      setConfirmOpen(false);
      toast.success('Wawancara dan data terkait berhasil dihapus permanen.');
      if (redirectAfterDelete) {
        router.push(PAGE_ROUTES.ADMIN_HOME);
      } else {
        router.refresh();
      }
    } catch (err) {
      const msg = err instanceof ApiHttpError ? err.message : 'Gagal menghapus wawancara.';
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  return {
    busy,
    backingUp,
    copied,
    copyingJson,
    confirmOpen,
    setConfirmOpen,
    pendingToggle,
    setPendingToggle,
    isPublished,
    copyLinkDisabled,
    relativeUrl,
    handleCopyLink,
    handleCopyJson,
    requestTogglePublish: (checked: boolean) => setPendingToggle(checked),
    handleTogglePublish,
    handleDelete,
  };
}

interface ToggleInterviewStatusDialogProps {
  pendingToggle: boolean | null;
  onCancel: () => void;
  displayName: string;
  busy: boolean;
  onConfirm: (nextPublished: boolean) => void;
}

export function ToggleInterviewStatusDialog({
  pendingToggle,
  onCancel,
  displayName,
  busy,
  onConfirm,
}: ToggleInterviewStatusDialogProps) {
  const activating = pendingToggle === true;
  return (
    <ConfirmActionDialog
      open={pendingToggle !== null}
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
      title={activating ? 'Aktifkan kembali wawancara ini?' : 'Arsipkan wawancara ini?'}
      description={
        activating
          ? `Tautan "${displayName}" akan kembali aktif di daftar utama dan dapat diakses narasumber.`
          : `Wawancara "${displayName}" akan dipindahkan ke Arsip dan tautannya dinonaktifkan sementara. Data responden sebelumnya tetap aman.`
      }
      confirmLabel={activating ? 'Aktifkan' : 'Arsipkan'}
      pendingLabel="Menyimpan..."
      pending={busy}
      onConfirm={() => {
        if (pendingToggle !== null) onConfirm(pendingToggle);
      }}
    />
  );
}

interface DeleteInterviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  displayName: string;
  sessionCount: number;
  busy: boolean;
  backingUp?: boolean;
  onConfirm: () => void;
  onConfirmWithBackup?: () => void | Promise<void>;
}

export function DeleteInterviewDialog({
  open,
  onOpenChange,
  displayName,
  sessionCount,
  busy,
  backingUp = false,
  onConfirm,
  onConfirmWithBackup,
}: DeleteInterviewDialogProps) {
  return (
    <ConfirmActionDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Hapus permanen wawancara ini?"
      description={
        sessionCount > 0
          ? `Tindakan ini menghapus permanen "${displayName}" beserta ${sessionCount} sesi jawaban, transkrip, foto selfie, dan seluruh rekaman audio terkait. Anda dapat mengunduh backup (.zip) terlebih dahulu sebelum dihapus.`
          : `Tindakan ini menghapus permanen "${displayName}". Data yang dihapus tidak dapat dikembalikan.`
      }
      confirmLabel="Hapus Permanen"
      pendingLabel="Menghapus..."
      variant="destructive"
      pending={busy}
      backupAction={
        onConfirmWithBackup
          ? {
              label: 'Backup & Hapus',
              pendingLabel: 'Membackup...',
              pending: backingUp,
              onConfirmWithBackup,
            }
          : undefined
      }
      onConfirm={onConfirm}
    />
  );
}
