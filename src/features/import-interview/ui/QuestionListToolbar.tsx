'use client';

import { CheckSquareIcon, SearchIcon, SparklesIcon, SquareIcon, XIcon } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { Facet } from '@/shared/ui/facet';
import { GroupedSectionSlot } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import { Spinner } from '@/shared/ui/spinner';
import { BulkSelectionTopper } from '@/shared/ui/topper';

export type QuestionFilterKind = 'all' | 'active' | 'disabled' | 'open' | 'binary';

const FILTER_OPTIONS: ReadonlyArray<{ value: QuestionFilterKind; label: string }> = [
  { value: 'all', label: 'Semua pertanyaan' },
  { value: 'active', label: 'Aktif saja' },
  { value: 'disabled', label: 'Nonaktif saja' },
  { value: 'open', label: 'Membutuhkan suara' },
  { value: 'binary', label: 'Membutuhkan pilihan' },
];

interface QuestionListToolbarProps {
  searchQuery: string;
  typeFilter: QuestionFilterKind;
  isFiltered: boolean;
  hasQuestions: boolean;
  audioCount: number;
  missingSrtCount: number;
  bulkRunning: boolean;
  bulkProgress: { done: number; total: number } | null;
  selectionMode: boolean;
  selectedCount: number;
  allVisibleSelected: boolean;
  selectedActiveCount: number;
  selectedInactiveCount: number;
  onSearchChange: (next: string) => void;
  onFilterChange: (next: QuestionFilterKind) => void;
  onResetFilters: () => void;
  onRunBulkSrt: () => void;
  onCancelBulkSrt: () => void;
  onStartSelection: () => void;
  onToggleSelectAllVisible: () => void;
  onClearSelection: () => void;
  onBulkSetDisabled: (disabled: boolean) => void;
}

export function QuestionListToolbar({
  searchQuery,
  typeFilter,
  hasQuestions,
  audioCount,
  missingSrtCount,
  bulkRunning,
  bulkProgress,
  selectionMode,
  selectedCount,
  allVisibleSelected,
  selectedActiveCount,
  selectedInactiveCount,
  onSearchChange,
  onFilterChange,
  onResetFilters,
  onRunBulkSrt,
  onCancelBulkSrt,
  onStartSelection,
  onToggleSelectAllVisible,
  onClearSelection,
  onBulkSetDisabled,
}: QuestionListToolbarProps) {
  return (
    <GroupedSectionSlot className="space-y-2 pt-0.5 pb-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <div className="relative min-w-0 flex-1 sm:max-w-sm">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari pertanyaan atau ID..."
              className="h-10 pr-9 pl-10 max-md:h-11"
              aria-label="Cari pertanyaan wawancara"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Reset pencarian pertanyaan"
                className="absolute top-1/2 right-1.5 flex size-8 -translate-y-1/2 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <XIcon className="size-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>

          <Facet
            groups={[
              {
                id: 'questionType',
                label: 'Tipe Pertanyaan',
                type: 'single',
                value: typeFilter,
                options: FILTER_OPTIONS,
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
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasQuestions ? (
            <Button
              type="button"
              variant={selectionMode ? 'secondary' : 'outline'}
              size="default"
              disabled={bulkRunning || selectionMode}
              tabIndex={selectionMode ? -1 : undefined}
              aria-hidden={selectionMode || undefined}
              onClick={onStartSelection}
              className={cn('h-10 max-md:h-11', selectionMode && 'pointer-events-none opacity-45')}
            >
              <CheckSquareIcon data-icon="inline-start" aria-hidden="true" />
              Pilih Semua
            </Button>
          ) : null}

          {audioCount > 0 ? (
            bulkRunning ? (
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={onCancelBulkSrt}
                className="h-10 max-md:h-11"
              >
                <Spinner className="size-3.5" />
                <SquareIcon className="size-3" aria-hidden="true" />
                Batalkan ({bulkProgress?.done ?? 0}/{bulkProgress?.total ?? 0})
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={onRunBulkSrt}
                className="h-10 max-md:h-11"
              >
                <SparklesIcon data-icon="inline-start" aria-hidden="true" />
                {missingSrtCount > 0
                  ? `Buat SRT Massal (${missingSrtCount})`
                  : `Buat Ulang SRT (${audioCount})`}
              </Button>
            )
          ) : null}
        </div>
      </div>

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
      </BulkSelectionTopper>
    </GroupedSectionSlot>
  );
}
