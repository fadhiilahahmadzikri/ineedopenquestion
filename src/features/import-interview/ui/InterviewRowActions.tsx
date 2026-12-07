'use client';

import {
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  SlidersHorizontalIcon,
  Trash2Icon,
} from 'lucide-react';
import { PAGE_ROUTES } from '@/shared/config';
import { ActionIconButton, ActionIconLink } from '@/shared/ui/action-icon-button';
import { Switch } from '@/shared/ui/switch';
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
  sessionCount: number;
  showCopyLink?: boolean;
  showOpenLink?: boolean;
  showManageLink?: boolean;
  redirectAfterDelete?: boolean;
}

export function InterviewRowActions({
  interviewId,
  slug,
  title,
  status,
  sessionCount,
  showCopyLink = true,
  showOpenLink = true,
  showManageLink = true,
  redirectAfterDelete = false,
}: InterviewRowActionsProps) {
  const {
    busy,
    copied,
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
    redirectAfterDelete,
  });

  return (
    <div className="flex items-center gap-1">
      <Tooltip>
        <TooltipTrigger render={<span className="inline-flex items-center px-1.5" />}>
          <Switch
            checked={isPublished}
            onCheckedChange={(checked) => requestTogglePublish(checked)}
            disabled={busy}
            aria-label={isPublished ? 'Sembunyikan wawancara' : 'Aktifkan wawancara'}
          />
        </TooltipTrigger>
        <TooltipContent>
          {isPublished ? 'Sedang aktif · Klik untuk sembunyikan' : 'Disembunyikan · Klik untuk aktifkan'}
        </TooltipContent>
      </Tooltip>

      {showCopyLink && (
        <ActionIconButton
          label={copied ? 'Tautan tersalin' : 'Salin tautan narasumber'}
          onClick={() => void handleCopyLink()}
          icon={
            copied ? (
              <CheckIcon className="size-4 text-emerald-500" aria-hidden="true" />
            ) : (
              <CopyIcon className="size-4" aria-hidden="true" />
            )
          }
        />
      )}

      {showOpenLink && isPublished && (
        <ActionIconLink
          href={relativeUrl}
          external
          label="Buka halaman narasumber"
          icon={<ExternalLinkIcon className="size-4" aria-hidden="true" />}
        />
      )}

      {showManageLink && (
        <ActionIconLink
          href={PAGE_ROUTES.ADMIN_INTERVIEW(interviewId)}
          label="Kelola wawancara"
          icon={<SlidersHorizontalIcon className="size-4" aria-hidden="true" />}
        />
      )}

      <ActionIconButton
        label="Hapus permanen"
        disabled={busy}
        onClick={() => setConfirmOpen(true)}
        className="text-muted-foreground hover:text-destructive"
        icon={<Trash2Icon className="size-4" aria-hidden="true" />}
      />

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
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
