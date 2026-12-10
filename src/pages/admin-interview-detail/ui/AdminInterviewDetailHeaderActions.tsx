'use client';

import { useState } from 'react';
import { GlobeIcon, LockIcon } from 'lucide-react';
import { InterviewActionsMenu, InterviewBuilderImportButton } from '@/features/import-interview';
import { ShareInterviewDialog } from '@/features/share-interview';
import type { InterviewVisibility } from '@/shared/config';
import { Button } from '@/shared/ui/button';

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
}: AdminInterviewDetailHeaderActionsProps) {
  const [shareOpen, setShareOpen] = useState(false);

  return (
    <>
      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="default"
          onClick={() => setShareOpen(true)}
          className="h-10 max-md:h-11"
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

        {isEditMode ? <InterviewBuilderImportButton /> : null}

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

      <ShareInterviewDialog
        open={shareOpen}
        onOpenChange={setShareOpen}
        interviewId={interviewId}
        interviewTitle={title}
        slug={slug}
        initialVisibility={visibility}
      />
    </>
  );
}
