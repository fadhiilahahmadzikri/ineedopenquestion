'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/shared/ui/alert-dialog';
import { deleteInterviewClient, updateInterviewStatusClient } from '../api/interview.client';

interface UseInterviewLifecycleOptions {
  interviewId: string;
  slug: string;
  status: 'draft' | 'published' | 'archived';
  redirectAfterDelete?: boolean;
}

export function useInterviewLifecycleActions({
  interviewId,
  slug,
  status,
  redirectAfterDelete = false,
}: UseInterviewLifecycleOptions) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  const isPublished = status === 'published';
  const relativeUrl = PAGE_ROUTES.INTERVIEW_LANDING(slug);

  async function handleCopyLink() {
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
      toast.success(checked ? 'Wawancara diaktifkan.' : 'Wawancara disembunyikan.');
      router.refresh();
    } catch (err) {
      const msg = err instanceof ApiHttpError ? err.message : 'Gagal mengubah status wawancara.';
      toast.error(msg);
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    try {
      await deleteInterviewClient(interviewId);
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
    copied,
    confirmOpen,
    setConfirmOpen,
    isPublished,
    relativeUrl,
    handleCopyLink,
    handleTogglePublish,
    handleDelete,
  };
}

interface DeleteInterviewDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  displayName: string;
  sessionCount: number;
  busy: boolean;
  onConfirm: () => void;
}

export function DeleteInterviewDialog({
  open,
  onOpenChange,
  displayName,
  sessionCount,
  busy,
  onConfirm,
}: DeleteInterviewDialogProps) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Hapus permanen wawancara ini?</AlertDialogTitle>
          <AlertDialogDescription>
            {sessionCount > 0
              ? `Tindakan ini menghapus permanen "${displayName}" beserta ${sessionCount} sesi jawaban, transkrip, dan seluruh rekaman audio terkait. Data tidak dapat dikembalikan.`
              : `Tindakan ini menghapus permanen "${displayName}". Data yang dihapus tidak dapat dikembalikan.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={busy}>Batal</AlertDialogCancel>
          <AlertDialogAction variant="destructive" disabled={busy} onClick={onConfirm}>
            {busy ? 'Menghapus…' : 'Hapus Permanen'}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
