'use client';

import { CheckSquareIcon, SearchIcon, SparklesIcon, SquareIcon, XIcon } from 'lucide-react';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Spinner } from '@/shared/ui/spinner';

export type QuestionFilterKind = 'all' | 'active' | 'disabled' | 'open' | 'binary';

const FILTER_LABELS: Record<QuestionFilterKind, string> = {
  all: 'Semua pertanyaan',
  active: 'Aktif saja',
  disabled: 'Nonaktif saja',
  open: 'Membutuhkan suara',
  binary: 'Membutuhkan pilihan',
};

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
  isFiltered,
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
    <div className="space-y-2 px-2.5 pt-0.5 pb-1.5 sm:px-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-52 flex-1 sm:max-w-xs">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Cari pertanyaan atau ID…"
              className="pl-10"
              aria-label="Cari pertanyaan wawancara"
            />
          </div>

          <Select
            value={typeFilter}
            onValueChange={(value) => {
              if (
                value === 'all' ||
                value === 'active' ||
                value === 'disabled' ||
                value === 'open' ||
                value === 'binary'
              ) {
                onFilterChange(value);
              }
            }}
          >
            <SelectTrigger className="w-48" aria-label="Filter tipe pertanyaan">
              <SelectValue>{FILTER_LABELS[typeFilter]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua pertanyaan</SelectItem>
              <SelectItem value="active">Aktif saja</SelectItem>
              <SelectItem value="disabled">Nonaktif saja</SelectItem>
              <SelectItem value="open">Membutuhkan suara</SelectItem>
              <SelectItem value="binary">Membutuhkan pilihan</SelectItem>
            </SelectContent>
          </Select>

          {isFiltered ? (
            <ActionIconButton
              label="Reset pencarian pertanyaan"
              onClick={onResetFilters}
              icon={<XIcon className="size-4" aria-hidden="true" />}
            />
          ) : null}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {hasQuestions ? (
            selectionMode ? (
              <>
                <Button type="button" variant="outline" size="sm" onClick={onToggleSelectAllVisible}>
                  {allVisibleSelected ? 'Lepas Semua' : 'Pilih Semua'}
                </Button>
                <Button type="button" variant="ghost" size="sm" onClick={onClearSelection}>
                  Batalkan ({selectedCount})
                </Button>
              </>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={bulkRunning}
                onClick={onStartSelection}
              >
                <CheckSquareIcon className="size-3.5" aria-hidden="true" />
                Pilih Massal
              </Button>
            )
          ) : null}

          {audioCount > 0 && !selectionMode ? (
            bulkRunning ? (
              <Button type="button" variant="outline" size="sm" onClick={onCancelBulkSrt}>
                <Spinner className="size-3.5" />
                <SquareIcon className="size-3" aria-hidden="true" />
                Batalkan ({bulkProgress?.done ?? 0}/{bulkProgress?.total ?? 0})
              </Button>
            ) : (
              <Button type="button" variant="outline" size="sm" onClick={onRunBulkSrt}>
                <SparklesIcon className="size-3.5" aria-hidden="true" />
                {missingSrtCount > 0
                  ? `Buat SRT Massal (${missingSrtCount})`
                  : `Buat Ulang SRT (${audioCount})`}
              </Button>
            )
          ) : null}
        </div>
      </div>

      {selectedCount > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/70 bg-card/85 px-3 py-2 text-xs lg:hidden">
          <span className="font-medium text-foreground">{selectedCount} pertanyaan dipilih</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedActiveCount > 0 ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => onBulkSetDisabled(true)}
              >
                Ubah ke Nonaktif
              </Button>
            ) : null}
            {selectedInactiveCount > 0 ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => onBulkSetDisabled(false)}
              >
                Aktifkan
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
