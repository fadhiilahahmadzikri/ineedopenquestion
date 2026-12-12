'use client';

import type { ReactNode } from 'react';
import { SaveIcon, Undo2Icon, XIcon } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';
import type {
  BuilderDiffJumpTarget,
  BuilderUnsavedChangesReport,
} from '../model/builder-unsaved-diff';
import { BuilderUnsavedChangesAccordion } from './BuilderUnsavedChangesAccordion';

export interface InterviewPublishCardBodyProps {
  isEditingExisting: boolean;
  submitting: boolean;
  unsavedChangesCount: number;
  unsavedChangesReport?: BuilderUnsavedChangesReport;
  questionCount: number;
  activeQuestionCount: number;
  questionsWithAudioCount: number;
  questionsWithSrtCount: number;
  linkedDestinationsCount: number;
  selectedCount?: number;
  selectedActiveCount?: number;
  selectedInactiveCount?: number;
  actionsSlot?: ReactNode;
  onDiscardChanges?: () => void;
  onJumpToDiffTarget?: (target: BuilderDiffJumpTarget) => void;
  onBulkSetDisabled?: (disabled: boolean) => void;
  onClearSelection?: () => void;
}

/**
 * Shared action and status panel rendered identically in the desktop sidebar card
 * and the mobile on-demand publish/save drawer.
 */
export function InterviewPublishCardBody({
  isEditingExisting,
  submitting,
  unsavedChangesCount,
  unsavedChangesReport,
  questionCount,
  activeQuestionCount,
  questionsWithAudioCount,
  questionsWithSrtCount,
  linkedDestinationsCount,
  selectedCount = 0,
  selectedActiveCount = 0,
  selectedInactiveCount = 0,
  actionsSlot,
  onDiscardChanges,
  onJumpToDiffTarget,
  onBulkSetDisabled,
  onClearSelection,
}: InterviewPublishCardBodyProps) {
  return (
    <div className="space-y-3.5 rounded-xl bg-card p-3.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
      {selectedCount > 0 ? (
        <div className="space-y-2 rounded-lg border border-border/70 bg-muted/35 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-foreground">
              {selectedCount} pertanyaan dipilih
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Batalkan pilihan pertanyaan"
              onClick={onClearSelection}
            >
              <XIcon className="size-3.5" aria-hidden="true" />
            </Button>
          </div>
          <div className="flex flex-col gap-1.5">
            {selectedActiveCount > 0 ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="w-full max-md:h-10"
                onClick={() => onBulkSetDisabled?.(true)}
              >
                Ubah ke Nonaktif ({selectedActiveCount})
              </Button>
            ) : null}
            {selectedInactiveCount > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full max-md:h-10"
                onClick={() => onBulkSetDisabled?.(false)}
              >
                Aktifkan ({selectedInactiveCount})
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Button
            type="submit"
            form="interview-builder-form"
            className="min-h-10 flex-1 max-md:h-11"
            disabled={submitting}
          >
            {submitting ? (
              <Spinner data-icon="inline-start" aria-hidden="true" />
            ) : (
              <SaveIcon data-icon="inline-start" aria-hidden="true" />
            )}
            {isEditingExisting ? 'Simpan' : 'Terbitkan'}
          </Button>
          {actionsSlot}
        </div>

        {onDiscardChanges && unsavedChangesCount > 0 ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full text-muted-foreground hover:text-foreground max-md:h-10"
            disabled={submitting}
            onClick={onDiscardChanges}
          >
            <Undo2Icon data-icon="inline-start" aria-hidden="true" />
            Batalkan perubahan ({unsavedChangesCount})
          </Button>
        ) : null}

        {unsavedChangesReport && onJumpToDiffTarget ? (
          <BuilderUnsavedChangesAccordion
            report={unsavedChangesReport}
            onJumpToTarget={onJumpToDiffTarget}
          />
        ) : null}
      </div>

      <div className="space-y-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
        <div className="flex items-center justify-between gap-2">
          <span>Pertanyaan aktif</span>
          <Badge variant="squircleNeutral">
            {activeQuestionCount < questionCount
              ? `${activeQuestionCount} / ${questionCount}`
              : questionCount}
          </Badge>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>Dengan audio</span>
          <Badge variant={questionsWithAudioCount > 0 ? 'squircleAmber' : 'squircleNeutral'}>
            {questionsWithAudioCount} / {questionCount}
          </Badge>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>Teks SRT aktif</span>
          <Badge variant={questionsWithSrtCount > 0 ? 'squircleEmerald' : 'squircleNeutral'}>
            {questionsWithSrtCount} siap
          </Badge>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span>Webhook aktif</span>
          <Badge variant={linkedDestinationsCount > 0 ? 'squircleEmerald' : 'squircleNeutral'}>
            {linkedDestinationsCount} saluran
          </Badge>
        </div>
      </div>
    </div>
  );
}
