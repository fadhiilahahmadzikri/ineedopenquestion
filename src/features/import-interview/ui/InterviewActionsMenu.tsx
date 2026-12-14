'use client';

import type { ReactElement } from 'react';
import Link from 'next/link';
import {
  ArchiveIcon,
  ArchiveRestoreIcon,
  CheckSquareIcon,
  CopyIcon,
  ExternalLinkIcon,
  FileJsonIcon,
  MessageSquareTextIcon,
  MoreVerticalIcon,
  QrCodeIcon,
  Share2Icon,
  SlidersHorizontalIcon,
  Trash2Icon,
  WorkflowIcon,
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
import { Tooltip, TooltipContent, TooltipTrigger } from '@/shared/ui/tooltip';
import { useOptionalFlowchartCoordinator } from './InterviewFlowchartCoordinator';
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
  visibility?: InterviewVisibility;
  activeShareCount?: number;
  sessionCount: number;
  isEditMode?: boolean;
  onOpenFlowchart?: () => void;
  onOpenShareDialog?: () => void;
  onSelectAllSessions?: () => void;
  trigger?: ReactElement;
}

export function InterviewActionsMenu({
  interviewId,
  slug,
  title,
  status,
  visibility = 'public',
  activeShareCount = 0,
  sessionCount,
  isEditMode = false,
  onOpenFlowchart,
  onOpenShareDialog,
  onSelectAllSessions,
  trigger,
}: InterviewActionsMenuProps) {
  const flowchartCoordinator = useOptionalFlowchartCoordinator();
  const handleOpenFlowchart = onOpenFlowchart ?? flowchartCoordinator?.openFlowchart;
  const {
    busy,
    backingUp,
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
                  trigger ?? (
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label="Menu aksi wawancara"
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

        <DropdownMenuContent align="end" className="w-60">
          {!isEditMode && onSelectAllSessions ? (
            <>
              <DropdownMenuItem className="md:hidden" onClick={onSelectAllSessions}>
                <CheckSquareIcon aria-hidden="true" />
                Pilih Semua
              </DropdownMenuItem>
              <DropdownMenuSeparator className="md:hidden" />
            </>
          ) : null}

          {isEditMode && handleOpenFlowchart ? (
            <DropdownMenuItem onClick={handleOpenFlowchart}>
              <WorkflowIcon aria-hidden="true" />
              Mode Flowchart
            </DropdownMenuItem>
          ) : null}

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
              Sesuaikan Wawancara Ini
            </DropdownMenuItem>
          )}

          <DropdownMenuSeparator />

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

          <DropdownMenuItem
            disabled={copyLinkDisabled}
            title={
              copyLinkDisabled
                ? 'Tambahkan orang yang boleh mengakses terlebih dahulu'
                : undefined
            }
            onClick={() => void handleCopyLink()}
          >
            <CopyIcon aria-hidden="true" />
            Salin tautan narasumber
          </DropdownMenuItem>

          <DropdownMenuItem
            disabled={!isPublished || copyLinkDisabled}
            onClick={() => window.open(relativeUrl, '_blank', 'noopener,noreferrer')}
          >
            <ExternalLinkIcon aria-hidden="true" />
            Buka halaman narasumber
          </DropdownMenuItem>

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
