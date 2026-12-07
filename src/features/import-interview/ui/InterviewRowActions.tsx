'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckIcon, CopyIcon, SlidersHorizontalIcon, Trash2Icon } from 'lucide-react';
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
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { deleteInterviewClient, updateInterviewStatusClient } from '../api/interview.client';

interface InterviewRowActionsProps {
  interviewId: string;
  slug: string;
  status: 'draft' | 'published' | 'archived';
  sessionCount: number;
  showManageLink?: boolean;
}

export function InterviewRowActions({
  interviewId,
  slug,
  status,
  sessionCount,
  showManageLink = true,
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

  const isPublished = status === 'published';

  return (
    <div className="flex items-center justify-end gap-1.5">
      <Tooltip>
        <TooltipTrigger render={<span className="inline-flex items-center px-1" />}>
          <Switch
            checked={isPublished}
            disabled={busy}
            aria-label={isPublished ? 'Sembunyikan wawancara' : 'Tayangkan wawancara'}
            onCheckedChange={(checked) => void handleTogglePublish(checked)}
          />
        </TooltipTrigger>
        <TooltipContent>
          {isPublished ? 'Tayang di halaman publik (klik untuk sembunyikan)' : 'Disembunyikan (klik untuk tayangkan)'}
        </TooltipContent>
      </Tooltip>

      <Tooltip>
        <TooltipTrigger
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="max-md:size-11 md:size-8"
              aria-label="Salin tautan narasumber"
              onClick={() => void handleCopyLink()}
            />
          }
        >
          {copied ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
        </TooltipTrigger>
        <TooltipContent>{copied ? 'Tautan disalin' : 'Salin tautan narasumber'}</TooltipContent>
      </Tooltip>

      {showManageLink ? (
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                render={<Link href={PAGE_ROUTES.ADMIN_INTERVIEW(interviewId)} />}
                nativeButton={false}
                variant="ghost"
                size="icon"
                className="max-md:size-11 md:size-8"
                aria-label="Kelola wawancara"
              />
            }
          >
            <SlidersHorizontalIcon aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent>Kelola pertanyaan &amp; jawaban</TooltipContent>
        </Tooltip>
      ) : null}

      {sessionCount === 0 ? (
        <AlertDialog>
          <Tooltip>
            <TooltipTrigger render={<span className="inline-flex" />}>
              <AlertDialogTrigger
                render={
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="max-md:size-11 md:size-8"
                    disabled={busy}
                    aria-label="Hapus wawancara"
                  />
                }
              >
                <Trash2Icon className="text-destructive" aria-hidden="true" />
              </AlertDialogTrigger>
            </TooltipTrigger>
            <TooltipContent>Hapus wawancara</TooltipContent>
          </Tooltip>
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
