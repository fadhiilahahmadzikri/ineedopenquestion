'use client';

import {
  ArrowLeftIcon,
  ArrowRightIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  MoreVerticalIcon,
  PencilIcon,
  SaveIcon,
  SearchIcon,
  SlidersHorizontalIcon,
} from 'lucide-react';
import type { InterviewVisibility } from '@/shared/config';
import { useStepSnackBar } from '@/shared/lib/hooks';
import { Button } from '@/shared/ui/button';
import { SnackBar, SnackBarAction, SnackBarDivider } from '@/shared/ui/snack-bar';
import { InterviewActionsMenu } from './InterviewActionsMenu';
import type { BuilderSectionTab } from './InterviewStepperTabs';

const BUILDER_SECTION_ORDER: readonly BuilderSectionTab[] = [
  'general',
  'questions',
  'advanced',
  'destinations',
] as const;

const BUILDER_SECTION_LABELS: Record<BuilderSectionTab, string> = {
  general: 'Informasi Umum',
  questions: 'Daftar Pertanyaan',
  advanced: 'Pengaturan Lanjutan',
  destinations: 'Backup Wawancara',
};

interface InterviewBuilderMobileSnackBarProps {
  activeSection: BuilderSectionTab;
  onSelectSection: (next: BuilderSectionTab) => void;
  isEditingExisting: boolean;
  submitting: boolean;
  unsavedChangesCount: number;
  selectedCount: number;
  onOpenImport?: () => void;
  onOpenSearch?: () => void;
  onOpenShare?: () => void;
  onOpenPublishDrawer?: () => void;
  interviewId?: string;
  interviewSlug?: string;
  interviewTitle?: string;
  editLifecycleMeta?: {
    status: 'draft' | 'published' | 'archived';
    visibility: InterviewVisibility;
    activeShareCount: number;
    sessionCount: number;
  };
}

/**
 * Floating mobile/compact SnackBar providing single-handed section navigation (< / >),
 * quick Import & Patch access (pencil icon), Share / Publish primary CTA, and overflow Morpher.
 */
export function InterviewBuilderMobileSnackBar({
  activeSection,
  onSelectSection,
  isEditingExisting,
  submitting,
  unsavedChangesCount,
  selectedCount,
  onOpenImport,
  onOpenSearch,
  onOpenShare,
  onOpenPublishDrawer,
  interviewId,
  interviewSlug,
  interviewTitle,
  editLifecycleMeta,
}: InterviewBuilderMobileSnackBarProps) {
  const stepper = useStepSnackBar({
    steps: BUILDER_SECTION_ORDER,
    activeStep: activeSection,
    onStepChange: onSelectSection,
  });

  const prevLabel = stepper.prevStep
    ? `Sebelumnya: ${BUILDER_SECTION_LABELS[stepper.prevStep]}`
    : 'Bagian awal';
  const nextLabel = stepper.nextStep
    ? `Berikutnya: ${BUILDER_SECTION_LABELS[stepper.nextStep]}`
    : 'Bagian terakhir';

  const statusBadgeCount = selectedCount > 0 ? selectedCount : unsavedChangesCount;

  return (
    <SnackBar visibility="compact" aria-label="Bilah navigasi dan aksi formulir">
      <SnackBarAction
        variant="nav"
        disabled={!stepper.canGoPrev}
        onClick={stepper.goPrev}
        aria-label={prevLabel}
        title={prevLabel}
      >
        <ChevronLeftIcon className="size-4" aria-hidden="true" />
      </SnackBarAction>

      {onOpenImport ? (
        <SnackBarAction
          variant="secondary"
          onClick={onOpenImport}
          aria-label="Impor & Patch Massal"
          title="Impor & Patch Massal"
        >
          <PencilIcon className="size-4" aria-hidden="true" />
        </SnackBarAction>
      ) : null}

      {!isEditingExisting && onOpenPublishDrawer ? (
        <SnackBarAction
          variant="secondary"
          onClick={onOpenPublishDrawer}
          aria-label="Ringkasan Terbitkan & Simpan"
          title="Ringkasan Terbitkan & Simpan"
          className="relative"
        >
          <SlidersHorizontalIcon className="size-4" aria-hidden="true" />
          {statusBadgeCount > 0 ? (
            <span className="inline-flex min-w-4 items-center justify-center rounded-full bg-primary/15 px-1 text-[10px] font-semibold tabular-nums text-foreground">
              {statusBadgeCount}
            </span>
          ) : null}
        </SnackBarAction>
      ) : null}

      <SnackBarDivider />

      {isEditingExisting ? (
        onOpenPublishDrawer ? (
          <SnackBarAction
            variant="primary"
            fill
            onClick={onOpenPublishDrawer}
            aria-label="Terbitkan & Simpan"
          >
            <SaveIcon aria-hidden="true" />
            <span>Terbitkan &amp; Simpan</span>
          </SnackBarAction>
        ) : (
          <SnackBarAction variant="secondary" fill disabled>
            <span>
              Langkah {stepper.currentIndex + 1}/{stepper.totalSteps}
            </span>
          </SnackBarAction>
        )
      ) : (
        <SnackBarAction
          variant="primary"
          fill
          type="submit"
          form="interview-builder-form"
          loading={submitting}
        >
          <SaveIcon aria-hidden="true" />
          <span>Terbitkan</span>
        </SnackBarAction>
      )}

      {onOpenSearch ? (
        <SnackBarAction
          variant="secondary"
          onClick={onOpenSearch}
          aria-label="Cari pertanyaan atau pengaturan formulir"
          title="Cari formulir"
        >
          <SearchIcon className="size-4" aria-hidden="true" />
        </SnackBarAction>
      ) : null}

      {isEditingExisting && interviewId && editLifecycleMeta ? (
        <InterviewActionsMenu
          interviewId={interviewId}
          slug={interviewSlug || 'wawancara'}
          title={interviewTitle}
          status={editLifecycleMeta.status}
          visibility={editLifecycleMeta.visibility}
          activeShareCount={editLifecycleMeta.activeShareCount}
          sessionCount={editLifecycleMeta.sessionCount}
          isEditMode
          onOpenShareDialog={onOpenShare}
          trigger={
            <SnackBarAction variant="secondary" aria-label="Menu aksi wawancara">
              <MoreVerticalIcon aria-hidden="true" />
            </SnackBarAction>
          }
        />
      ) : null}

      <SnackBarAction
        variant="nav"
        disabled={!stepper.canGoNext}
        onClick={stepper.goNext}
        aria-label={nextLabel}
        title={nextLabel}
      >
        <ChevronRightIcon className="size-4" aria-hidden="true" />
      </SnackBarAction>
    </SnackBar>
  );
}

/**
 * Inline Prev/Next section buttons shown on desktop (>= lg) where the bottom mobile
 * SnackBar is hidden cleanly.
 */
export function InterviewDesktopSectionFooter({
  activeSection,
  onSelectSection,
  trailingHint,
}: {
  activeSection: BuilderSectionTab;
  onSelectSection: (next: BuilderSectionTab) => void;
  trailingHint?: string;
}) {
  const stepper = useStepSnackBar({
    steps: BUILDER_SECTION_ORDER,
    activeStep: activeSection,
    onStepChange: onSelectSection,
  });

  return (
    <div className="hidden items-center justify-between gap-2 border-t border-border/60 pt-4 lg:flex">
      {stepper.prevStep ? (
        <Button
          type="button"
          variant="ghost"
          onClick={() => onSelectSection(stepper.prevStep!)}
        >
          <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
          Kembali ke {BUILDER_SECTION_LABELS[stepper.prevStep]}
        </Button>
      ) : (
        <span />
      )}

      {stepper.nextStep ? (
        <Button
          type="button"
          variant="outline"
          onClick={() => onSelectSection(stepper.nextStep!)}
        >
          Lanjut ke {BUILDER_SECTION_LABELS[stepper.nextStep]}
          <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
        </Button>
      ) : trailingHint ? (
        <span className="text-xs text-muted-foreground">{trailingHint}</span>
      ) : null}
    </div>
  );
}
