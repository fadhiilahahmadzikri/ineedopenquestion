'use client';

import { useState, type ReactNode } from 'react';
import { MoreVerticalIcon } from 'lucide-react';
import {
  InterviewActionsMenu,
  useOptionalFlowchartCoordinator,
} from '@/features/import-interview';
import { ShareInterviewDialog } from '@/features/share-interview';
import { InterviewQrDialog } from '@/widgets/interview-qr';
import type { InterviewVisibility } from '@/shared/config';
import { useIsCompactBuilder } from '@/shared/lib/hooks';
import { cn } from '@/shared/lib/utils';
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
  onSelectAllSessions,
  layout = 'header',
  snackBarLeading,
}: AdminInterviewDetailHeaderActionsProps) {
  const [localShareOpen, setLocalShareOpen] = useState(false);
  const [localQrOpen, setLocalQrOpen] = useState(false);
  const isCompactBuilder = useIsCompactBuilder();
  const coordinator = useOptionalFlowchartCoordinator();
  const shareOpen = coordinator ? coordinator.shareOpen : localShareOpen;
  const setShareOpen = coordinator ? coordinator.setShareOpen : setLocalShareOpen;
  const qrOpen = coordinator ? coordinator.qrOpen : localQrOpen;
  const setQrOpen = coordinator ? coordinator.setQrOpen : setLocalQrOpen;
  const hideCompactEditHeaderControls = layout === 'header' && isEditMode && isCompactBuilder;

  const qrDialog = (
    <InterviewQrDialog
      open={qrOpen}
      onOpenChange={setQrOpen}
      slug={slug}
      interviewTitle={title}
      status={status}
      visibility={visibility}
    />
  );

  const shareDialog = (
    <ShareInterviewDialog
      open={shareOpen}
      onOpenChange={setShareOpen}
      interviewId={interviewId}
      interviewTitle={title}
      slug={slug}
      initialVisibility={visibility}
      onOpenQrDialog={() => setQrOpen(true)}
    />
  );

  if (hideCompactEditHeaderControls) {
    return (
      <>
        {shareDialog}
        {qrDialog}
      </>
    );
  }

  if (layout === 'snack-bar') {
    return (
      <>
        {snackBarLeading}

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
          onOpenQrDialog={() => setQrOpen(true)}
          onSelectAllSessions={onSelectAllSessions}
          trigger={
            <SnackBarAction variant="secondary" aria-label="Menu aksi wawancara">
              <MoreVerticalIcon aria-hidden="true" />
            </SnackBarAction>
          }
        />

        {shareDialog}
        {qrDialog}
      </>
    );
  }

  return (
    <>
      <div className={cn('flex shrink-0 items-center gap-2', isEditMode && 'justify-end')}>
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
          onOpenQrDialog={() => setQrOpen(true)}
          onSelectAllSessions={onSelectAllSessions}
        />
      </div>

      {shareDialog}
      {qrDialog}
    </>
  );
}
