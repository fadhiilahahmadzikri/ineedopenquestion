'use client';

import type { ReactNode } from 'react';
import type { QuestionFilterKind } from '../model/question-filter';
import { InterviewBuilderSearchTrigger } from './InterviewBuilderSearchDrawer';
import { QuestionListToolbarActions } from './QuestionListToolbar';

interface InterviewBuilderRightToolbarProps {
  searchOpen: boolean;
  onToggleSearch: () => void;
  showQuestionControls: boolean;
  questionTypeFilter: QuestionFilterKind;
  hasQuestions: boolean;
  bulkRunning: boolean;
  questionSelectionMode: boolean;
  onQuestionFilterChange: (next: QuestionFilterKind) => void;
  onStartQuestionSelection: () => void;
  sidebarTopSlot?: ReactNode;
}

/**
 * Top bar above the desktop right sidebar pairing the form search trigger with conditional
 * Daftar Pertanyaan controls (Filter + Pilih Semua) and the form actions overflow menu.
 */
export function InterviewBuilderRightToolbar({
  searchOpen,
  onToggleSearch,
  showQuestionControls,
  questionTypeFilter,
  hasQuestions,
  bulkRunning,
  questionSelectionMode,
  onQuestionFilterChange,
  onStartQuestionSelection,
  sidebarTopSlot,
}: InterviewBuilderRightToolbarProps) {
  return (
    <div
      data-slot="builder-right-toolbar"
      className="mb-0.5 flex h-14 w-full shrink-0 items-center gap-1.5 bg-background"
    >
      <InterviewBuilderSearchTrigger
        open={searchOpen}
        onOpen={onToggleSearch}
        compact={showQuestionControls}
      />
      {showQuestionControls ? (
        <QuestionListToolbarActions
          typeFilter={questionTypeFilter}
          hasQuestions={hasQuestions}
          bulkRunning={bulkRunning}
          selectionMode={questionSelectionMode}
          onFilterChange={onQuestionFilterChange}
          onResetFilters={() => onQuestionFilterChange('all')}
          onStartSelection={onStartQuestionSelection}
        />
      ) : null}
      {sidebarTopSlot}
    </div>
  );
}
