'use client';

import type { ReactNode } from 'react';
import { FileSlidersIcon, SaveIcon } from 'lucide-react';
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
  questionsWithAudioCount: number;
  questionsWithSrtCount: number;
  linkedDestinationsCount: number;
  actionsSlot?: ReactNode;
  onOpenJsonModal: () => void;
}

/**
 * Right-hand sticky builder sidebar containing JSON patch/import tools
 * and the conditional Publish & Save panel when dirty or creating new.
 */
export function InterviewBuilderSidebarAside({
  showPublishCard,
  isEditingExisting,
  submitting,
  unsavedChangesCount,
  questionCount,
  questionsWithAudioCount,
  questionsWithSrtCount,
  linkedDestinationsCount,
  actionsSlot,
  onOpenJsonModal,
}: InterviewBuilderSidebarAsideProps) {
  return (
    <aside className="relative z-10 space-y-4 lg:sticky lg:top-[72px]">
      <Card variant="tray" size="sm">
        <div className="px-3.5 pt-2.5 pb-2">
          <CardTitle className="text-sm font-semibold">Impor &amp; Patch JSON</CardTitle>
        </div>
        <div className="space-y-2.5 rounded-xl bg-card p-3.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
          <p className="text-xs leading-relaxed text-muted-foreground">
            Unggah skema JSON lengkap, unduh template terpisah, atau patch field per ID.
          </p>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="w-full justify-start gap-2"
            onClick={onOpenJsonModal}
          >
            <FileSlidersIcon className="size-4" aria-hidden="true" />
            Impor &amp; Patch JSON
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

            <div className="space-y-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
              <div className="flex items-center justify-between gap-2">
                <span>Total pertanyaan</span>
                <Badge variant="squircleNeutral">{questionCount}</Badge>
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
