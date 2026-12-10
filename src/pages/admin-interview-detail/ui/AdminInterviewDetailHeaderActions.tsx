'use client';

import { useState, type ReactNode } from 'react';
import { GlobeIcon, LockIcon, MoreVerticalIcon, Share2Icon } from 'lucide-react';
import {
  InterviewActionsMenu,
  useOptionalFlowchartCoordinator,
} from '@/features/import-interview';
import { ShareInterviewDialog } from '@/features/share-interview';
import type { InterviewVisibility } from '@/shared/config';
import { useIsCompactBuilder } from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { SnackBarAction } from '@/shared/ui/snack-bar';

interface AdminInterviewDetailHeaderActionsProps {
  interviewId: string;
  slug: string;
  title: string;
  status: 'draft' | 'published' | 'archived';
  visibility: InterviewVisibility;
  activeShareCount: number;
  sessionCount: number;
  isEditMode?: boolean;
  fluidShare?: boolean;
  onSelectAllSessions?: () => void;
  layout?: 'header' | 'snack-bar';
  snackBarLeading?: ReactNode;
}

export function AdminInterviewDetailHeaderActions({
  interviewId,
  slug,
  title,
  status,
  visibility,
  activeShareCount,
  sessionCount,
  isEditMode = false,
  fluidShare = false,
  onSelectAllSessions,
  layout = 'header',
  snackBarLeading,
}: AdminInterviewDetailHeaderActionsProps) {
  const [localShareOpen, setLocalShareOpen] = useState(false);
  const isCompactBuilder = useIsCompactBuilder();
  const coordinator = useOptionalFlowchartCoordinator();
  const shareOpen = coordinator ? coordinator.shareOpen : localShareOpen;
  const setShareOpen = coordinator ? coordinator.setShareOpen : setLocalShareOpen;
  const hideCompactEditHeaderControls = layout === 'header' && isEditMode && isCompactBuilder;

  const shareDialog = (
    <ShareInterviewDialog
      open={shareOpen}
      onOpenChange={setShareOpen}
      interviewId={interviewId}
      interviewTitle={title}
      slug={slug}
      initialVisibility={visibility}
    />
  );

  if (hideCompactEditHeaderControls) {
    return shareDialog;
  }

  if (layout === 'snack-bar') {
    return (
      <>
        {snackBarLeading}

        <SnackBarAction
          variant="primary"
          fill
          onClick={() => setShareOpen(true)}
          aria-label="Bagikan wawancara"
        >
          <Share2Icon aria-hidden="true" />
          <span>Bagikan</span>
          {visibility === 'private' ? (
            <span className="opacity-75 tabular-nums">({activeShareCount})</span>
          ) : null}
        </SnackBarAction>

        <InterviewActionsMenu
          interviewId={interviewId}
          slug={slug}
          title={title}
          status={status}
          visibility={visibility}
          activeShareCount={activeShareCount}
          sessionCount={sessionCount}
          isEditMode={isEditMode}
          onOpenShareDialog={() => setShareOpen(true)}
          onSelectAllSessions={onSelectAllSessions}
          trigger={
            <SnackBarAction variant="secondary" aria-label="Menu aksi wawancara">
              <MoreVerticalIcon aria-hidden="true" />
            </SnackBarAction>
          }
        />

        {shareDialog}
      </>
    );
  }

  return (
    <>
      <div className={cn('flex items-center gap-2', fluidShare && 'w-full')}>
        <Button
          type="button"
          variant="outline"
          size="default"
          onClick={() => setShareOpen(true)}
          className={cn('h-10 max-md:h-11', fluidShare && 'flex-1 justify-center')}
        >
          {visibility === 'private' ? (
            <LockIcon className="size-3.5 text-amber-400" aria-hidden="true" />
          ) : (
            <GlobeIcon className="size-3.5 text-emerald-400" aria-hidden="true" />
          )}
          <span>Bagikan</span>
          {visibility === 'private' ? (
            <span className="text-muted-foreground tabular-nums">({activeShareCount})</span>
          ) : null}
        </Button>

        <InterviewActionsMenu
          interviewId={interviewId}
          slug={slug}
          title={title}
          status={status}
          visibility={visibility}
          activeShareCount={activeShareCount}
          sessionCount={sessionCount}
          isEditMode={isEditMode}
          onOpenShareDialog={() => setShareOpen(true)}
          onSelectAllSessions={onSelectAllSessions}
        />
      </div>

      {shareDialog}
    </>
  );
}
