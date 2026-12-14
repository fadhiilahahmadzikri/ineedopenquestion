'use client';

import Link from 'next/link';
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  FileJsonIcon,
  MoreVerticalIcon,
  PencilIcon,
  QrCodeIcon,
  Share2Icon,
  SlidersHorizontalIcon,
  Trash2Icon,
} from 'lucide-react';
import { PAGE_ROUTES, type InterviewVisibility } from '@/shared/config';
import { Button } from '@/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Spinner } from '@/shared/ui/spinner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import {
  DeleteInterviewDialog,
  ToggleInterviewStatusDialog,
  useInterviewLifecycleActions,
} from './use-interview-lifecycle-actions';

interface InterviewRowActionsProps {
  interviewId: string;
  slug: string;
  title?: string;
  status: 'draft' | 'published' | 'archived';
  visibility?: InterviewVisibility;
  activeShareCount?: number;
  sessionCount: number;
  showCopyLink?: boolean;
  showOpenLink?: boolean;
  showManageLink?: boolean;
  redirectAfterDelete?: boolean;
  triggerVariant?: 'icon' | 'folder-key';
  onOpenShareDialog?: () => void;
}

export function InterviewRowActions({
  interviewId,
  slug,
  title,
  status,
  visibility = 'public',
  activeShareCount = 0,
  sessionCount,
  showCopyLink = true,
  showOpenLink = true,
  showManageLink = true,
  redirectAfterDelete = false,
  triggerVariant = 'icon',
  onOpenShareDialog,
}: InterviewRowActionsProps) {
  const {
    busy,
    backingUp,
    copied,
    confirmOpen,
    setConfirmOpen,
    pendingToggle,
    setPendingToggle,
    isPublished,
    copyLinkDisabled,
    relativeUrl,
    handleCopyLink,
    handleCopyJson,
    requestTogglePublish,
    handleTogglePublish,
    handleDelete,
  } = useInterviewLifecycleActions({
    interviewId,
    slug,
    status,
    visibility,
    activeShareCount,
    redirectAfterDelete,
  });

  const displayName = title?.trim() || slug;

  return (
    <>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger
            render={
              <DropdownMenuTrigger
                render={
                  triggerVariant === 'folder-key' ? (
                    <button
                      type="button"
                      disabled={busy}
                      className="gf-key gf-key--more"
                      aria-label={`Menu aksi ${displayName}`}
                    />
                  ) : (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={busy}
                      aria-label={`Menu aksi ${displayName}`}
                    />
                  )
                }
              />
            }
          >
            {busy ? (
              <Spinner className="size-4" aria-hidden="true" />
            ) : triggerVariant === 'folder-key' ? (
              <svg className="gf-glyph gf-glyph--more" viewBox="0 0 30 12" aria-hidden="true">
                <rect x="1" y="1.5" width="8" height="9" rx="3.4" />
                <rect x="11" y="1.5" width="8" height="9" rx="3.4" />
                <rect x="21" y="1.5" width="8" height="9" rx="3.4" />
              </svg>
            ) : (
              <MoreVerticalIcon className="size-4" aria-hidden="true" />
            )}
          </TooltipTrigger>
          <TooltipContent>Aksi wawancara</TooltipContent>
        </Tooltip>

        <DropdownMenuContent align="end" className="w-60">
          {showManageLink ? (
            <DropdownMenuItem
              render={<Link href={PAGE_ROUTES.ADMIN_INTERVIEW(interviewId)} prefetch={false} />}
              nativeButton={false}
            >
              <SlidersHorizontalIcon aria-hidden="true" />
              Kelola wawancara
            </DropdownMenuItem>
          ) : null}

          <DropdownMenuItem
            render={
              <Link
                href={`${PAGE_ROUTES.ADMIN_INTERVIEW(interviewId)}?mode=edit`}
                prefetch={false}
              />
            }
            nativeButton={false}
          >
            <PencilIcon aria-hidden="true" />
            Sesuaikan wawancara
          </DropdownMenuItem>

          <DropdownMenuItem
            disabled={busy}
            onClick={() => requestTogglePublish(!isPublished)}
          >
            {isPublished ? <ArchiveIcon aria-hidden="true" /> : <ArchiveRestoreIcon aria-hidden="true" />}
            {isPublished ? 'Arsipkan wawancara' : 'Aktifkan kembali'}
          </DropdownMenuItem>

          {onOpenShareDialog ? (
            <DropdownMenuItem onClick={onOpenShareDialog}>
              <Share2Icon aria-hidden="true" />
              Bagikan wawancara
            </DropdownMenuItem>
          ) : null}

          <DropdownMenuItem
            render={
              <Link
                href={PAGE_ROUTES.INTERVIEW_QR(slug)}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
            nativeButton={false}
          >
            <QrCodeIcon aria-hidden="true" />
            QR Wawancara
          </DropdownMenuItem>

          {showCopyLink ? (
            <DropdownMenuItem
              disabled={copyLinkDisabled}
              title={
                copyLinkDisabled
                  ? 'Tambahkan orang yang boleh mengakses terlebih dahulu'
                  : undefined
              }
              onClick={() => void handleCopyLink()}
            >
              {copyLinkDisabled ? (
                <CopyIcon aria-hidden="true" />
              ) : copied ? (
                <CheckIcon className="text-emerald-500" aria-hidden="true" />
              ) : (
                <CopyIcon aria-hidden="true" />
              )}
              {copied ? 'Tautan tersalin' : 'Salin tautan narasumber'}
            </DropdownMenuItem>
          ) : null}

          {showOpenLink ? (
            <DropdownMenuItem
              disabled={!isPublished || copyLinkDisabled}
              onClick={() => window.open(relativeUrl, '_blank', 'noopener,noreferrer')}
            >
              <ExternalLinkIcon aria-hidden="true" />
              Buka halaman narasumber
            </DropdownMenuItem>
          ) : null}

          <DropdownMenuItem
            disabled={busy}
            icon={<FileJsonIcon aria-hidden="true" />}
            onAsyncClick={handleCopyJson}
          >
            Salin Teks JSON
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
        displayName={displayName}
        busy={busy}
        onConfirm={(next) => void handleTogglePublish(next)}
      />

      <DeleteInterviewDialog
        open={confirmOpen}
        onOpenChange={setConfirmOpen}
        displayName={displayName}
        sessionCount={sessionCount}
        busy={busy}
        backingUp={backingUp}
        onConfirmWithBackup={() => handleDelete(true)}
        onConfirm={() => void handleDelete(false)}
      />
    </>
  );
}
