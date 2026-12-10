'use client';

import { FileSlidersIcon, WorkflowIcon } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, CardTitle } from '@/shared/ui/card';
import { UnsavedChangesIndicator } from '@/shared/ui/unsaved-changes-indicator';
import {
  InterviewPublishCardBody,
  type InterviewPublishCardBodyProps,
} from './InterviewPublishCardBody';

interface InterviewBuilderSidebarAsideProps extends InterviewPublishCardBodyProps {
  showPublishCard: boolean;
  onOpenJsonModal: () => void;
  onOpenFlowchart?: () => void;
}

/**
 * Right-hand desktop builder sidebar (>= lg) containing Flowchart studio / JSON tools
 * and the conditional Publish & Save panel inside the sticky column container.
 */
export function InterviewBuilderSidebarAside({
  showPublishCard,
  onOpenJsonModal,
  onOpenFlowchart,
  ...publishProps
}: InterviewBuilderSidebarAsideProps) {
  return (
    <aside className="relative z-10 hidden space-y-4 lg:block">
      <Card variant="tray" size="sm">
        <div className="px-3.5 pt-2.5 pb-2">
          <CardTitle className="text-sm font-semibold">Editor Visual &amp; Massal</CardTitle>
        </div>
        <div className="space-y-2 rounded-xl bg-card p-3.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Susun node pertanyaan langsung lewat Mode Flowchart, atau impor skema JSON dan PlantUML.
          </p>
          {onOpenFlowchart ? (
            <Button
              type="button"
              variant="default"
              size="sm"
              className="w-full justify-start gap-2"
              onClick={onOpenFlowchart}
            >
              <WorkflowIcon className="size-4" aria-hidden="true" />
              Mode Flowchart
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full justify-start gap-2"
            onClick={onOpenJsonModal}
          >
            <FileSlidersIcon className="size-4" aria-hidden="true" />
            Impor &amp; Patch Massal
          </Button>
        </div>
      </Card>

      {showPublishCard ? (
        <Card variant="tray" size="sm">
          <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 pt-2.5 pb-2">
            <CardTitle className="text-sm font-semibold">Terbitkan &amp; Simpan</CardTitle>
            <UnsavedChangesIndicator count={publishProps.unsavedChangesCount} />
          </div>
          <InterviewPublishCardBody {...publishProps} />
        </Card>
      ) : null}
    </aside>
  );
}
