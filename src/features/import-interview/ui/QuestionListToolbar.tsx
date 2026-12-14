'use client';

import { CheckSquareIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { Button } from '@/shared/ui/button';
import { Facet } from '@/shared/ui/facet';
import { BulkSelectionTopper } from '@/shared/ui/topper';
import { QUESTION_FILTER_OPTIONS, type QuestionFilterKind } from '../model/question-filter';

interface QuestionListToolbarActionsProps {
  typeFilter: QuestionFilterKind;
  hasQuestions: boolean;
  bulkRunning: boolean;
  selectionMode: boolean;
  onFilterChange: (next: QuestionFilterKind) => void;
  onResetFilters: () => void;
  onStartSelection: () => void;
}

/**
 * Compact Facet filter + Select All icon controls rendered in the top-right desktop toolbar
 * when Daftar Pertanyaan is active, and in the section header on compact/standalone views.
 */
export function QuestionListToolbarActions({
  typeFilter,
  hasQuestions,
  bulkRunning,
  selectionMode,
  onFilterChange,
  onResetFilters,
  onStartSelection,
}: QuestionListToolbarActionsProps) {
  return (
    <div className="flex shrink-0 items-center gap-1.5">
      <Facet
        groups={[
          {
            id: 'questionType',
            label: 'Tipe Pertanyaan',
            type: 'single',
            value: typeFilter,
            options: QUESTION_FILTER_OPTIONS,
            onChange: (value) => {
              if (
                value === 'all' ||
                value === 'active' ||
                value === 'disabled' ||
                value === 'open' ||
                value === 'binary'
              ) {
                onFilterChange(value);
              }
            },
          },
        ]}
        activeCount={typeFilter === 'all' ? 0 : 1}
        onReset={onResetFilters}
        title="Filter Pertanyaan"
        description="Saring daftar pertanyaan berdasarkan status atau jenis jawaban."
        triggerLabel="Filter tipe pertanyaan"
        triggerClassName="h-10 w-10 max-md:h-11 max-md:w-11"
      />

      {hasQuestions ? (
        <ActionIconButton
          label="Pilih Semua"
          icon={<CheckSquareIcon className="size-4" aria-hidden="true" />}
          variant={selectionMode ? 'secondary' : 'outline'}
          size="icon"
          disabled={bulkRunning || selectionMode}
          tabIndex={selectionMode ? -1 : undefined}
          aria-hidden={selectionMode || undefined}
          onClick={onStartSelection}
          className={cn(
            'h-10 w-10 shrink-0 max-md:h-11 max-md:w-11',
            selectionMode && 'pointer-events-none opacity-45',
          )}
        />
      ) : null}
    </div>
  );
}

interface QuestionListToolbarProps {
  selectionMode: boolean;
  selectedCount: number;
  selectedAudioCount?: number;
  allVisibleSelected: boolean;
  selectedActiveCount: number;
  selectedInactiveCount: number;
  onToggleSelectAllVisible: () => void;
  onClearSelection: () => void;
  onBulkSetDisabled: (disabled: boolean) => void;
  onOpenBulkSrtSelected?: () => void;
  onOpenBulkMediaSelected?: () => void;
}

export function QuestionListToolbar({
  selectionMode,
  selectedCount,
  selectedAudioCount = 0,
  allVisibleSelected,
  selectedActiveCount,
  selectedInactiveCount,
  onToggleSelectAllVisible,
  onClearSelection,
  onBulkSetDisabled,
  onOpenBulkSrtSelected,
  onOpenBulkMediaSelected,
}: QuestionListToolbarProps) {
  return (
    <BulkSelectionTopper
      open={selectionMode}
      summaryLabel={
        selectedCount > 0 ? `${selectedCount} pertanyaan dipilih` : 'Mode pilih pertanyaan'
      }
      allSelected={allVisibleSelected}
      onToggleSelectAll={onToggleSelectAllVisible}
      onCancel={onClearSelection}
      ariaLabel="Tindakan pilihan massal pertanyaan"
    >
      {selectedActiveCount > 0 ? (
        <Button
          type="button"
          variant="secondary"
          size="default"
          onClick={() => onBulkSetDisabled(true)}
          className="h-10 w-full max-md:h-11 sm:w-auto"
        >
          Ubah ke Nonaktif
        </Button>
      ) : null}
      {selectedInactiveCount > 0 ? (
        <Button
          type="button"
          variant="outline"
          size="default"
          onClick={() => onBulkSetDisabled(false)}
          className="h-10 w-full max-md:h-11 sm:w-auto"
        >
          Aktifkan
        </Button>
      ) : null}
      {selectedAudioCount > 0 && onOpenBulkSrtSelected ? (
        <Button
          type="button"
          variant="outline"
          size="default"
          onClick={onOpenBulkSrtSelected}
          className="h-10 w-full max-md:h-11 sm:w-auto"
        >
          Buat Ulang SRT ({selectedAudioCount})
        </Button>
      ) : null}
      {selectedCount > 0 && onOpenBulkMediaSelected ? (
        <Button
          type="button"
          variant="outline"
          size="default"
          onClick={onOpenBulkMediaSelected}
          className="h-10 w-full max-md:h-11 sm:w-auto"
        >
          Atur Link Media ({selectedCount})
        </Button>
      ) : null}
    </BulkSelectionTopper>
  );
}
