'use client';

import { FileSlidersIcon } from 'lucide-react';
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
}

/**
 * Right-hand sticky desktop builder sidebar (>= lg) containing JSON patch/import
 * tools and the conditional Publish & Save panel.
 */
export function InterviewBuilderSidebarAside({
  showPublishCard,
  onOpenJsonModal,
  ...publishProps
}: InterviewBuilderSidebarAsideProps) {
  return (
    <aside className="relative z-10 hidden space-y-4 lg:sticky lg:top-[72px] lg:block">
      <Card variant="tray" size="sm">
        <div className="px-3.5 pt-2.5 pb-2">
          <CardTitle className="text-sm font-semibold">Impor &amp; Patch Massal</CardTitle>
        </div>
        <div className="space-y-2.5 rounded-xl bg-card p-3.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Unggah skema JSON atau kode PlantUML (.puml), unduh template, atau patch field massal.
          </p>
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
