'use client';

import type { ReactNode } from 'react';
import { FileSlidersIcon, SaveIcon, Undo2Icon, XIcon } from 'lucide-react';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardTitle } from '@/shared/ui/card';
import { Spinner } from '@/shared/ui/spinner';
import { UnsavedChangesIndicator } from '@/shared/ui/unsaved-changes-indicator';

interface InterviewBuilderSidebarAsideProps {
  showPublishCard: boolean;
  isEditingExisting: boolean;
  submitting: boolean;
  unsavedChangesCount: number;
  questionCount: number;
  activeQuestionCount: number;
  questionsWithAudioCount: number;
  questionsWithSrtCount: number;
  linkedDestinationsCount: number;
  selectedCount?: number;
  selectedActiveCount?: number;
  selectedInactiveCount?: number;
  actionsSlot?: ReactNode;
  onOpenJsonModal: () => void;
  onDiscardChanges?: () => void;
  onBulkSetDisabled?: (disabled: boolean) => void;
  onClearSelection?: () => void;
}

/**
 * Right-hand sticky builder sidebar containing JSON patch/import tools
 * and the conditional Publish & Save panel when dirty, selecting questions, or creating new.
 */
export function InterviewBuilderSidebarAside({
  showPublishCard,
  isEditingExisting,
  submitting,
  unsavedChangesCount,
  questionCount,
  activeQuestionCount,
  questionsWithAudioCount,
  questionsWithSrtCount,
  linkedDestinationsCount,
  selectedCount = 0,
  selectedActiveCount = 0,
  selectedInactiveCount = 0,
  actionsSlot,
  onOpenJsonModal,
  onDiscardChanges,
  onBulkSetDisabled,
  onClearSelection,
}: InterviewBuilderSidebarAsideProps) {
  return (
    <aside className="relative z-10 space-y-4 lg:sticky lg:top-[72px]">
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
            <UnsavedChangesIndicator count={unsavedChangesCount} />
          </div>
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
                      className="w-full"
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
                      className="w-full"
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
                  className="min-h-10 flex-1"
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
                  className="w-full text-muted-foreground hover:text-foreground"
                  disabled={submitting}
                  onClick={onDiscardChanges}
                >
                  <Undo2Icon data-icon="inline-start" aria-hidden="true" />
                  Batalkan perubahan ({unsavedChangesCount})
                </Button>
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
        </Card>
      ) : null}
    </aside>
  );
}
