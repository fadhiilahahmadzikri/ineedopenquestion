'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckIcon, CopyIcon, Trash2Icon } from 'lucide-react';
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
  AlertDialogTrigger,
} from '@/shared/ui/alert-dialog';
import { Button } from '@/shared/ui/button';
import { Switch } from '@/shared/ui/switch';
import { deleteInterviewClient, updateInterviewStatusClient } from '../api/interview.client';

interface InterviewRowActionsProps {
  interviewId: string;
  slug: string;
  status: 'draft' | 'published' | 'archived';
  sessionCount: number;
}

export function InterviewRowActions({
  interviewId,
  slug,
  status,
  sessionCount,
}: InterviewRowActionsProps) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleCopyLink() {
    const url = `${window.location.origin}${PAGE_ROUTES.INTERVIEW_LANDING(slug)}`;
    await navigator.clipboard?.writeText(url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  async function handleTogglePublish(checked: boolean) {
    setBusy(true);
    try {
      await updateInterviewStatusClient(interviewId, checked ? 'published' : 'archived');
      router.refresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete() {
    setBusy(true);
    try {
      await deleteInterviewClient(interviewId);
      router.push(PAGE_ROUTES.ADMIN_HOME);
      router.refresh();
    } catch (error) {
      if (error instanceof ApiHttpError) {
        alert(error.message);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex items-center gap-3">
      <div className="flex items-center gap-2">
        <Switch
          checked={status === 'published'}
          disabled={busy}
          onCheckedChange={(checked) => void handleTogglePublish(checked)}
          title={status === 'published' ? 'Aktif di halaman publik' : 'Disembunyikan'}
        />
        <span className="text-xs text-muted-foreground">
          {status === 'published' ? 'Aktif' : 'Nonaktif'}
        </span>
      </div>

      <Button type="button" variant="outline" size="sm" onClick={() => void handleCopyLink()}>
        {copied ? <CheckIcon data-icon="inline-start" /> : <CopyIcon data-icon="inline-start" />}
        {copied ? 'Disalin' : 'Salin Tautan'}
      </Button>

      {sessionCount === 0 ? (
        <AlertDialog>
          <AlertDialogTrigger render={<Button variant="ghost" size="sm" disabled={busy} />}>
            <Trash2Icon className="size-4 text-destructive" />
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Hapus wawancara ini?</AlertDialogTitle>
              <AlertDialogDescription>
                Wawancara yang belum memiliki responden dapat dihapus permanen.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Batal</AlertDialogCancel>
              <AlertDialogAction variant="destructive" onClick={() => void handleDelete()}>
                Hapus
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ) : null}
    </div>
  );
}
