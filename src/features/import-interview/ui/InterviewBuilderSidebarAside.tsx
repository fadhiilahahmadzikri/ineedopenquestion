'use client';

import { useState } from 'react';
import { FileSlidersIcon, SparklesIcon, SquareIcon, WorkflowIcon } from 'lucide-react';
import { Button } from '@/shared/ui/button';
import { Card, CardTitle } from '@/shared/ui/card';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { Spinner } from '@/shared/ui/spinner';
import { UnsavedChangesIndicator } from '@/shared/ui/unsaved-changes-indicator';
import {
  InterviewPublishCardBody,
  type InterviewPublishCardBodyProps,
} from './InterviewPublishCardBody';

interface InterviewBuilderSidebarAsideProps extends InterviewPublishCardBodyProps {
  showPublishCard: boolean;
  onOpenJsonModal: () => void;
  onOpenFlowchart?: () => void;
  audioCount?: number;
  missingSrtCount?: number;
  bulkSrtRunning?: boolean;
  bulkSrtProgress?: { done: number; total: number } | null;
  bulkSrtSummary?: string | null;
  onRunBulkSrt?: () => void;
  onCancelBulkSrt?: () => void;
}

/**
 * Right-hand desktop builder sidebar (>= lg) containing Flowchart studio, JSON tools,
 * bulk SRT generation, and the conditional Publish & Save panel inside the sticky column container.
 */
export function InterviewBuilderSidebarAside({
  showPublishCard,
  onOpenJsonModal,
  onOpenFlowchart,
  audioCount = 0,
  missingSrtCount = 0,
  bulkSrtRunning = false,
  bulkSrtProgress = null,
  bulkSrtSummary = null,
  onRunBulkSrt,
  onCancelBulkSrt,
  ...publishProps
}: InterviewBuilderSidebarAsideProps) {
  const [confirmSrtOpen, setConfirmSrtOpen] = useState(false);

  const srtButtonLabel =
    missingSrtCount > 0
      ? `Buat SRT Massal (${missingSrtCount})`
      : audioCount > 0
        ? `Buat Ulang SRT (${audioCount})`
        : 'Buat SRT Massal (0)';
  const srtTargetCount = missingSrtCount > 0 ? missingSrtCount : audioCount;

  return (
    <aside
      data-slot="builder-sidebar-scroll"
      className="relative z-10 -mx-1.5 hidden min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-1.5 pt-1.5 pb-2 lg:block"
    >
      <Card variant="tray" size="sm">
        <div className="px-3.5 pt-2.5 pb-2">
          <CardTitle className="text-sm font-semibold">Editor Visual &amp; Massal</CardTitle>
        </div>
        <div className="space-y-2 rounded-xl bg-card p-3.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Susun node pertanyaan langsung lewat Mode Flowchart, impor skema, atau buat SRT massal.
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
          {bulkSrtRunning && onCancelBulkSrt ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full justify-start gap-2"
              onClick={onCancelBulkSrt}
            >
              <Spinner className="size-3.5" aria-hidden="true" />
              <SquareIcon className="size-3" aria-hidden="true" />
              Batalkan ({bulkSrtProgress?.done ?? 0}/{bulkSrtProgress?.total ?? 0})
            </Button>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={audioCount === 0 || !onRunBulkSrt}
              className="w-full justify-start gap-2"
              onClick={() => setConfirmSrtOpen(true)}
            >
              <SparklesIcon className="size-4" aria-hidden="true" />
              {srtButtonLabel}
            </Button>
          )}
          {bulkSrtSummary ? (
            <p className="pt-0.5 text-xs leading-relaxed text-muted-foreground" role="status">
              {bulkSrtSummary}
            </p>
          ) : null}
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

      <ConfirmActionDialog
        open={confirmSrtOpen}
        onOpenChange={setConfirmSrtOpen}
        title={missingSrtCount > 0 ? 'Buat SRT untuk audio pertanyaan?' : 'Buat ulang seluruh SRT audio?'}
        description={
          missingSrtCount > 0
            ? `Sebanyak ${srtTargetCount} file audio pertanyaan yang belum memiliki subtitle akan ditranskrip menjadi SRT secara berurutan.`
            : `Sebanyak ${srtTargetCount} file audio pertanyaan akan ditranskrip ulang untuk memperbarui seluruh subtitle SRT.`
        }
        confirmLabel={missingSrtCount > 0 ? 'Ya, Buat SRT' : 'Ya, Buat Ulang SRT'}
        onConfirm={() => {
          setConfirmSrtOpen(false);
          onRunBulkSrt?.();
        }}
      />
    </aside>
  );
}
