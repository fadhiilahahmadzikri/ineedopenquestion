'use client';

import Link from 'next/link';
import {
  CopyIcon,
  ExternalLinkIcon,
  EyeIcon,
  EyeOffIcon,
  MessageSquareTextIcon,
  MoreVerticalIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
} from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import {
  DeleteInterviewDialog,
  ToggleInterviewStatusDialog,
  useInterviewLifecycleActions,
} from './use-interview-lifecycle-actions';

interface InterviewActionsMenuProps {
  interviewId: string;
  slug: string;
  title?: string;
  status: 'draft' | 'published' | 'archived';
  sessionCount: number;
  isEditMode?: boolean;
}

export function InterviewActionsMenu({
  interviewId,
  slug,
  title,
  status,
  sessionCount,
  isEditMode = false,
}: InterviewActionsMenuProps) {
  const {
    busy,
    backingUp,
    confirmOpen,
    setConfirmOpen,
    pendingToggle,
    setPendingToggle,
    isPublished,
    relativeUrl,
    handleCopyLink,
    requestTogglePublish,
    handleTogglePublish,
    handleDelete,
  } = useInterviewLifecycleActions({
    interviewId,
    slug,
    status,
    redirectAfterDelete: true,
  });

  const detailUrl = PAGE_ROUTES.ADMIN_INTERVIEW(interviewId);

  return (
    <>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger
            render={
              <DropdownMenuTrigger
                render={
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="max-md:size-11 md:size-9"
                    aria-label="Menu aksi wawancara"
                  />
                }
              />
            }
          >
            <MoreVerticalIcon className="size-4" aria-hidden="true" />
          </TooltipTrigger>
          <TooltipContent>Aksi lainnya</TooltipContent>
        </Tooltip>

        <DropdownMenuContent align="end" className="w-60">
          {isEditMode ? (
            <DropdownMenuItem render={<Link href={detailUrl} />} nativeButton={false}>
              <MessageSquareTextIcon aria-hidden="true" />
              Lihat Jawaban Masuk
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem
              render={<Link href={`${detailUrl}?mode=edit`} />}
              nativeButton={false}
            >
              <SlidersHorizontalIcon aria-hidden="true" />
              Ubah Pertanyaan &amp; Webhook
            </DropdownMenuItem>
          )}

          <DropdownMenuSeparator />

          <DropdownMenuItem
            disabled={busy}
            onClick={() => requestTogglePublish(!isPublished)}
          >
            {isPublished ? <EyeOffIcon aria-hidden="true" /> : <EyeIcon aria-hidden="true" />}
            {isPublished ? 'Sembunyikan wawancara' : 'Aktifkan wawancara'}
          </DropdownMenuItem>

          <DropdownMenuItem onClick={() => void handleCopyLink()}>
            <CopyIcon aria-hidden="true" />
            Salin tautan narasumber
          </DropdownMenuItem>

          <DropdownMenuItem
            disabled={!isPublished}
            onClick={() => window.open(relativeUrl, '_blank', 'noopener,noreferrer')}
          >
            <ExternalLinkIcon aria-hidden="true" />
            Buka halaman narasumber
          </DropdownMenuItem>

          <DropdownMenuSeparator />

          <DropdownMenuItem
            variant="destructive"
            disabled={busy}
            onClick={() => setConfirmOpen(true)}
          >
            <Trash2Icon aria-hidden="true" />
            Hapus permanen
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <ToggleInterviewStatusDialog
        pendingToggle={pendingToggle}
        onCancel={() => setPendingToggle(null)}
        displayName={title?.trim() || slug}
        busy={busy}
        onConfirm={(next) => void handleTogglePublish(next)}
      />

      <DeleteInterviewDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        displayName={title?.trim() || slug}
        sessionCount={sessionCount}
        busy={busy}
        backingUp={backingUp}
        onConfirmWithBackup={() => handleDelete(true)}
        onConfirm={() => void handleDelete(false)}
      />
    </>
  );
}
