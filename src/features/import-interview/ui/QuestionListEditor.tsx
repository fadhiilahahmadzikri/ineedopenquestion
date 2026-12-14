'use client';

import { useEffect, useState, type MutableRefObject } from 'react';
import { GitBranchIcon, PlusIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { SkepticismMode } from '@/entities/interview';
import { triggerJsonDownload } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  GroupedList,
  GroupedListItem,
  GroupedSection,
} from '@/shared/ui/grouped-list';
import { HoldDistortionStage } from '@/shared/ui/hold-distortion';
import { SortableListContainer } from '@/shared/ui/sortable-list';
import {
  END_NODE_ID,
  formatQuestionTargetLabel,
  nextAvailableQuestionId,
  patchBuilderQuestionAtIndex,
  removeBuilderQuestionAtIndex,
  withQuestionActiveState,
  type BuilderQuestion,
} from '../model/builder';
import { matchesQuestionFilter, type QuestionFilterKind } from '../model/question-filter';
import type { QuestionBulkSrtStatus } from '../model/use-bulk-question-srt';
import type { QuestionModalJumpTarget } from '../model/use-builder-diff-navigation';
import {
  buildQuestionFullContextJson,
  type QuestionCopyContextDraft,
} from '../model/question-context-export';
import { QuestionEditorDialog } from './QuestionEditorDialog';
import { QuestionListToolbar, QuestionListToolbarActions } from './QuestionListToolbar';
import { QuestionRowEditor } from './QuestionRowEditor';

interface QuestionListEditorProps {
  interviewId?: string;
  draftContext?: QuestionCopyContextDraft;
  locale?: 'id-ID' | 'en-US';
  skepticismMode?: SkepticismMode;
  questions: BuilderQuestion[];
  defaultMaxAnswerSeconds: number;
  selectedIds?: readonly string[];
  typeFilter?: QuestionFilterKind;
  onTypeFilterChange?: (next: QuestionFilterKind) => void;
  selectionMode?: boolean;
  onSelectionModeChange?: (next: boolean) => void;
  hideInlineToolbar?: boolean;
  sessionEditedIds?: ReadonlySet<string>;
  highlightedAnchorId?: string | null;
  revealQuestionHandlerRef?: MutableRefObject<((questionId: string) => void) | null>;
  modalJumpTarget?: QuestionModalJumpTarget | null;
  onClearModalJumpTarget?: () => void;
  bulkRunning?: boolean;
  bulkStatusById?: Record<string, QuestionBulkSrtStatus>;
  onSelectedIdsChange?: (nextIds: string[]) => void;
  onBulkSetDisabled?: (disabled: boolean) => void;
  onOpenBulkSrtSelected?: () => void;
  onOpenBulkMediaSelected?: () => void;
  onChange: (next: BuilderQuestion[]) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
  onQuestionRemoved?: (index: number) => void;
}

export function QuestionListEditor({
  interviewId,
  draftContext,
  locale = 'id-ID',
  skepticismMode = 'global',
  questions,
  defaultMaxAnswerSeconds,
  selectedIds: controlledSelectedIds,
  typeFilter: controlledTypeFilter,
  onTypeFilterChange,
  selectionMode: controlledSelectionMode,
  onSelectionModeChange,
  hideInlineToolbar = false,
  sessionEditedIds,
  highlightedAnchorId,
  revealQuestionHandlerRef,
  modalJumpTarget = null,
  onClearModalJumpTarget,
  bulkRunning = false,
  bulkStatusById = {},
  onSelectedIdsChange,
  onBulkSetDisabled,
  onOpenBulkSrtSelected,
  onOpenBulkMediaSelected,
  onChange,
  getError,
  onTouchField,
  onQuestionRemoved,
}: QuestionListEditorProps) {
  const [localTypeFilter, setLocalTypeFilter] = useState<QuestionFilterKind>('all');
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [deleteTargetIndex, setDeleteTargetIndex] = useState<number | null>(null);
  const [localSelectedIds, setLocalSelectedIds] = useState<string[]>([]);
  const [localSelectionMode, setLocalSelectionMode] = useState(false);

  const typeFilter = controlledTypeFilter ?? localTypeFilter;
  const setTypeFilter = onTypeFilterChange ?? setLocalTypeFilter;
  const selectedIds = controlledSelectedIds ?? localSelectedIds;
  const setSelectedIds = onSelectedIdsChange ?? setLocalSelectedIds;
  const setSelectionMode = onSelectionModeChange ?? setLocalSelectionMode;
  const selectionMode = (controlledSelectionMode ?? localSelectionMode) || selectedIds.length > 0;
  const selectedSet = new Set(selectedIds);

  function targetLabel(targetId: string): string {
    return formatQuestionTargetLabel(questions, targetId);
  }

  function updateAt(idx: number, patch: Partial<BuilderQuestion>) {
    onChange(patchBuilderQuestionAtIndex(questions, idx, patch));
  }

  async function handleCopyQuestionContext(q: BuilderQuestion, idx: number) {
    try {
      const payloadJson = buildQuestionFullContextJson({
        question: q,
        index: idx,
        questions,
        interviewId,
        draftContext,
        getError,
      });
      await navigator.clipboard.writeText(payloadJson);
      toast.success(`Seluruh konteks Pertanyaan #${idx + 1} disalin.`);
    } catch {
      toast.error('Gagal menyalin konteks pertanyaan ke clipboard.');
    }
  }

  function enterSelectionWithId(questionId: string) {
    setSelectionMode(true);
    setSelectedIds(selectedSet.has(questionId) ? [...selectedIds] : [...selectedIds, questionId]);
  }

  function toggleSelectId(questionId: string) {
    const next = selectedSet.has(questionId)
      ? selectedIds.filter((id) => id !== questionId)
      : [...selectedIds, questionId];
    setSelectedIds(next);
  }

  function clearSelection() {
    setSelectionMode(false);
    setSelectedIds([]);
  }

  function applyBulkActiveChange(disabled: boolean) {
    if (onBulkSetDisabled) {
      onBulkSetDisabled(disabled);
      setSelectionMode(false);
      return;
    }
    if (selectedSet.size === 0) return;
    onChange(
      questions.map((q) => (selectedSet.has(q.id) ? withQuestionActiveState(q, !disabled) : q)),
    );
    clearSelection();
  }

  function addQuestion(kind: 'open' | 'binary') {
    const newId = nextAvailableQuestionId(questions);
    const prevLast = questions[questions.length - 1];
    const updatedPrev = questions.map((q, i) => {
      if (i !== questions.length - 1) return q;
      if (prevLast?.type === 'open' && q.type === 'open' && q.next === END_NODE_ID) {
        return { ...q, next: newId };
      }
      return q;
    });

    const added: BuilderQuestion =
      kind === 'open'
        ? {
            id: newId,
            type: 'open',
            prompt: '',
            helper: '',
            promptAudioUrl: '',
            optional: false,
            maxAnswerSeconds: defaultMaxAnswerSeconds,
            next: END_NODE_ID,
          }
        : {
            id: newId,
            type: 'binary',
            prompt: '',
            helper: '',
            promptAudioUrl: '',
            positiveLabel: 'Ya',
            positiveNext: END_NODE_ID,
            negativeLabel: 'Tidak',
            negativeNext: END_NODE_ID,
          };

    onChange([...updatedPrev, added]);
    setTypeFilter('all');
    setEditingQuestionId(newId);
  }

  function removeAt(idx: number) {
    if (questions.length <= 1) return;
    const removedId = questions[idx]?.id;
    const nextDraft = removeBuilderQuestionAtIndex({ startId: undefined, questions }, idx);
    onChange(nextDraft.questions);
    onQuestionRemoved?.(idx);
    if (removedId && selectedSet.has(removedId)) {
      setSelectedIds(selectedIds.filter((id) => id !== removedId));
    }
    if (editingQuestionId === removedId) {
      setEditingQuestionId(null);
    }
    setDeleteTargetIndex(null);
  }

  function handleQuestionReorder(
    nextVisible: Array<{ question: BuilderQuestion; index: number }>,
  ) {
    if (isFiltered || bulkRunning || selectionMode) return;
    onChange(nextVisible.map((entry) => entry.question));
  }

  const isFiltered = typeFilter !== 'all';
  const visibleQuestions = questions
    .map((question, index) => ({ question, index }))
    .filter(({ question }) => matchesQuestionFilter(question, typeFilter));

  const activeCount = questions.filter((q) => !q.disabled).length;
  const allVisibleSelected =
    visibleQuestions.length > 0 &&
    visibleQuestions.every(({ question }) => selectedSet.has(question.id));
  const selectedQuestions = questions.filter((q) => selectedSet.has(q.id));
  const selectedActiveCount = selectedQuestions.filter((q) => !q.disabled).length;
  const selectedInactiveCount = selectedQuestions.filter((q) => Boolean(q.disabled)).length;

  const activeEditingQuestionId = modalJumpTarget?.questionId ?? editingQuestionId;
  const editingIndex = activeEditingQuestionId
    ? questions.findIndex((q) => q.id === activeEditingQuestionId)
    : -1;
  const editingQuestion = editingIndex >= 0 ? (questions[editingIndex] ?? null) : null;

  useEffect(() => {
    if (!revealQuestionHandlerRef) return;
    const visibleSet = new Set(visibleQuestions.map(({ question }) => question.id));
    revealQuestionHandlerRef.current = (targetId: string) => {
      if (!visibleSet.has(targetId)) {
        setTypeFilter('all');
      }
    };
    return () => {
      revealQuestionHandlerRef.current = null;
    };
  }, [revealQuestionHandlerRef, visibleQuestions, setTypeFilter]);

  return (
    <GroupedSection
      title={
        activeCount < questions.length
          ? `Daftar Pertanyaan (${activeCount} aktif / ${questions.length})`
          : `Daftar Pertanyaan (${questions.length})`
      }
      description="Ketuk baris untuk ubah, tahan untuk pilih massal, atau seret urutan."
      action={
        !hideInlineToolbar ? (
          <QuestionListToolbarActions
            typeFilter={typeFilter}
            hasQuestions={questions.length > 0}
            bulkRunning={bulkRunning}
            selectionMode={selectionMode}
            onFilterChange={setTypeFilter}
            onResetFilters={() => setTypeFilter('all')}
            onStartSelection={() => setSelectionMode(true)}
          />
        ) : undefined
      }
    >
      <QuestionListToolbar
        selectionMode={selectionMode}
        selectedCount={selectedIds.length}
        selectedAudioCount={
          questions.filter((q) => selectedSet.has(q.id) && Boolean(q.promptAudioUrl.trim())).length
        }
        allVisibleSelected={allVisibleSelected}
        selectedActiveCount={selectedActiveCount}
        selectedInactiveCount={selectedInactiveCount}
        onToggleSelectAllVisible={() => {
          if (allVisibleSelected) {
            const visibleIds = new Set(visibleQuestions.map(({ question }) => question.id));
            setSelectedIds(selectedIds.filter((id) => !visibleIds.has(id)));
            return;
          }
          const next = new Set(selectedIds);
          for (const { question } of visibleQuestions) next.add(question.id);
          setSelectedIds([...next]);
        }}
        onClearSelection={clearSelection}
        onBulkSetDisabled={applyBulkActiveChange}
        onOpenBulkSrtSelected={onOpenBulkSrtSelected}
        onOpenBulkMediaSelected={onOpenBulkMediaSelected}
      />

      <HoldDistortionStage>
        <SortableListContainer
          items={visibleQuestions}
          getId={({ question }) => question.id}
          disabled={isFiltered || bulkRunning || selectionMode}
          onReorder={handleQuestionReorder}
        >
          <GroupedList>
            {visibleQuestions.length === 0 ? (
              <GroupedListItem className="flex flex-wrap items-center justify-between gap-3 py-6">
                <p className="text-sm text-muted-foreground">
                  Tidak ada pertanyaan yang cocok dengan filter ini.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setTypeFilter('all')}
                >
                  Reset Filter
                </Button>
              </GroupedListItem>
            ) : (
              visibleQuestions.map(({ question: q, index: idx }, visibleIdx) => (
                <QuestionRowEditor
                  key={q.id}
                  question={q}
                  index={idx}
                  isFirst={visibleIdx === 0}
                  isLast={visibleIdx === visibleQuestions.length - 1}
                  canDelete={questions.length > 1 && !bulkRunning}
                  dragDisabled={isFiltered || bulkRunning || selectionMode}
                  selectionMode={selectionMode}
                  isSelected={selectedSet.has(q.id)}
                  isSessionEdited={Boolean(sessionEditedIds?.has(q.id))}
                  isJumpHighlighted={highlightedAnchorId === `builder-question-${q.id}`}
                  bulkStatus={bulkStatusById[q.id] ?? 'idle'}
                  onOpenEditor={() => {
                    onClearModalJumpTarget?.();
                    setEditingQuestionId(q.id);
                  }}
                  onCopyContext={() => void handleCopyQuestionContext(q, idx)}
                  onRequestDelete={() => setDeleteTargetIndex(idx)}
                  onToggleActive={(active) =>
                    onChange(
                      questions.map((item, i) =>
                        i === idx ? withQuestionActiveState(item, active) : item,
                      ),
                    )
                  }
                  onEnterSelectionMode={() => enterSelectionWithId(q.id)}
                  onToggleSelect={() => toggleSelectId(q.id)}
                  getError={getError}
                />
              ))
            )}

            <div className="grid grid-cols-1 gap-[1px] border-t border-border/55 bg-surface-tray sm:grid-cols-2">
              <button
                type="button"
                onClick={() => addQuestion('open')}
                className="flex h-12 cursor-pointer items-center justify-center gap-2 bg-card px-4 text-sm font-medium text-muted-foreground transition-colors outline-none hover:bg-surface-row-hover hover:text-foreground focus-visible:bg-surface-row-hover focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                <PlusIcon className="size-4" aria-hidden="true" />
                Membutuhkan Suara
              </button>
              <button
                type="button"
                onClick={() => addQuestion('binary')}
                className="flex h-12 cursor-pointer items-center justify-center gap-2 bg-card px-4 text-sm font-medium text-muted-foreground transition-colors outline-none hover:bg-surface-row-hover hover:text-foreground focus-visible:bg-surface-row-hover focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
              >
                <GitBranchIcon className="size-4" aria-hidden="true" />
                Membutuhkan Pilihan
              </button>
            </div>
          </GroupedList>
        </SortableListContainer>
      </HoldDistortionStage>

      <QuestionEditorDialog
        key={editingQuestion?.id ?? 'closed'}
        open={editingQuestion !== null}
        onOpenChange={(open) => {
          if (!open) {
            setEditingQuestionId(null);
            onClearModalJumpTarget?.();
          }
        }}
        interviewId={interviewId}
        locale={locale}
        skepticismMode={skepticismMode}
        question={editingQuestion}
        index={editingIndex}
        questions={questions}
        targetLabel={targetLabel}
        highlightedField={
          modalJumpTarget && editingQuestion?.id === modalJumpTarget.questionId
            ? { key: modalJumpTarget.fieldKey, nonce: modalJumpTarget.nonce }
            : null
        }
        onPatch={(patch) => {
          if (editingIndex >= 0) updateAt(editingIndex, patch);
        }}
        getError={getError}
        onTouchField={onTouchField}
      />

      <ConfirmActionDialog
        open={deleteTargetIndex !== null}
        onOpenChange={(open) => {
          if (!open) setDeleteTargetIndex(null);
        }}
        title="Hapus pertanyaan ini?"
        description={
          deleteTargetIndex !== null && questions[deleteTargetIndex]
            ? `Pertanyaan "${questions[deleteTargetIndex].prompt.trim() || `#${deleteTargetIndex + 1}`}" akan dihapus dari alur wawancara.`
            : undefined
        }
        confirmLabel="Hapus"
        variant="destructive"
        backupAction={{
          label: 'Backup & Hapus',
          onConfirmWithBackup: () => {
            if (deleteTargetIndex !== null) {
              const target = questions[deleteTargetIndex];
              if (target) {
                triggerJsonDownload(target, `backup-pertanyaan-${target.id}.json`);
              }
              removeAt(deleteTargetIndex);
            }
          },
        }}
        onConfirm={() => {
          if (deleteTargetIndex !== null) {
            removeAt(deleteTargetIndex);
          }
        }}
      />
    </GroupedSection>
  );
}
