'use client';

import { useEffect, useRef, useState } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { GitBranchIcon, PlusIcon } from 'lucide-react';
import { validateQuestionAudioUrl } from '@/entities/interview';
import { triggerJsonDownload } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { generateQuestionAudioSrtClient } from '../api/interview.client';
import {
  END_NODE_ID,
  nextAvailableQuestionId,
  withQuestionActiveState,
  type BuilderQuestion,
} from '../model/builder';
import { QuestionEditorDialog } from './QuestionEditorDialog';
import { QuestionListToolbar, type QuestionFilterKind } from './QuestionListToolbar';
import { QuestionRowEditor, type QuestionBulkSrtStatus } from './QuestionRowEditor';

interface QuestionListEditorProps {
  interviewId?: string;
  locale?: 'id-ID' | 'en-US';
  questions: BuilderQuestion[];
  defaultMaxAnswerSeconds: number;
  selectedIds?: readonly string[];
  onSelectedIdsChange?: (nextIds: string[]) => void;
  onBulkSetDisabled?: (disabled: boolean) => void;
  onChange: (next: BuilderQuestion[]) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
  onQuestionRemoved?: (index: number) => void;
}

export function QuestionListEditor({
  interviewId,
  locale = 'id-ID',
  questions,
  defaultMaxAnswerSeconds,
  selectedIds: controlledSelectedIds,
  onSelectedIdsChange,
  onBulkSetDisabled,
  onChange,
  getError,
  onTouchField,
  onQuestionRemoved,
}: QuestionListEditorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<QuestionFilterKind>('all');
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [deleteTargetIndex, setDeleteTargetIndex] = useState<number | null>(null);
  const [localSelectedIds, setLocalSelectedIds] = useState<string[]>([]);
  const [localSelectionMode, setLocalSelectionMode] = useState(false);
  const [bulkStatusById, setBulkStatusById] = useState<Record<string, QuestionBulkSrtStatus>>({});
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);
  const [bulkSummary, setBulkSummary] = useState<string | null>(null);
  const bulkCancelRef = useRef(false);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const selectedIds = controlledSelectedIds ?? localSelectedIds;
  const setSelectedIds = onSelectedIdsChange ?? setLocalSelectedIds;
  const selectionMode = localSelectionMode || selectedIds.length > 0;
  const selectedSet = new Set(selectedIds);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function targetLabel(targetId: string): string {
    if (targetId === END_NODE_ID) return 'Selesai (Halaman Terima Kasih)';
    const idx = questions.findIndex((q) => q.id === targetId);
    if (idx === -1) return 'Selesai';
    const preview = questions[idx]?.prompt.trim() || '(Belum ditulis)';
    return `#${idx + 1}: ${preview.slice(0, 36)}${preview.length > 36 ? '…' : ''}`;
  }

  function updateAt(idx: number, patch: Partial<BuilderQuestion>) {
    onChange(
      questions.map((item, i) => {
        if (i !== idx) return item;
        const merged = { ...item, ...patch } as BuilderQuestion;
        return patch.disabled === undefined && 'disabled' in patch
          ? withQuestionActiveState(merged, true)
          : merged;
      }),
    );
  }

  function enterSelectionWithId(questionId: string) {
    setLocalSelectionMode(true);
    setSelectedIds(selectedSet.has(questionId) ? [...selectedIds] : [...selectedIds, questionId]);
  }

  function toggleSelectId(questionId: string) {
    const next = selectedSet.has(questionId)
      ? selectedIds.filter((id) => id !== questionId)
      : [...selectedIds, questionId];
    setSelectedIds(next);
  }

  function clearSelection() {
    setLocalSelectionMode(false);
    setSelectedIds([]);
  }

  function applyBulkActiveChange(disabled: boolean) {
    if (onBulkSetDisabled) {
      onBulkSetDisabled(disabled);
      setLocalSelectionMode(false);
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
    setSearchQuery('');
    setTypeFilter('all');
    setEditingQuestionId(newId);
  }

  function removeAt(idx: number) {
    if (questions.length <= 1) return;
    const removedId = questions[idx]?.id;
    const fallbackNext = questions[idx + 1]?.id ?? END_NODE_ID;
    const nextList = questions
      .filter((_, i) => i !== idx)
      .map((q) => {
        if (q.type === 'open') {
          return { ...q, next: q.next === removedId ? fallbackNext : q.next };
        }
        return {
          ...q,
          positiveNext: q.positiveNext === removedId ? fallbackNext : q.positiveNext,
          negativeNext: q.negativeNext === removedId ? fallbackNext : q.negativeNext,
        };
      });
    onChange(nextList);
    onQuestionRemoved?.(idx);
    if (removedId && selectedSet.has(removedId)) {
      setSelectedIds(selectedIds.filter((id) => id !== removedId));
    }
    if (editingQuestionId === removedId) {
      setEditingQuestionId(null);
    }
    setDeleteTargetIndex(null);
  }

  function handleDragEnd(event: DragEndEvent) {
    if (isFiltered || bulkRunning || selectionMode) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = questions.findIndex((q) => q.id === active.id);
    const newIndex = questions.findIndex((q) => q.id === over.id);
    if (oldIndex === -1 || newIndex === -1 || oldIndex === newIndex) return;
    onChange(arrayMove(questions, oldIndex, newIndex));
  }

  async function runBulkSrt(targets: BuilderQuestion[]) {
    if (targets.length === 0 || bulkRunning) return;

    bulkCancelRef.current = false;
    setBulkRunning(true);
    setBulkSummary(null);
    setBulkProgress({ done: 0, total: targets.length });
    setBulkStatusById((prev) => {
      const next = { ...prev };
      for (const item of targets) next[item.id] = 'idle';
      return next;
    });

    let working = [...questions];
    let okCount = 0;
    let failCount = 0;

    for (let i = 0; i < targets.length; i++) {
      if (bulkCancelRef.current) break;
      const target = targets[i];
      if (!target) continue;

      setBulkStatusById((prev) => ({ ...prev, [target.id]: 'processing' }));
      const validUrl = validateQuestionAudioUrl(target.promptAudioUrl.trim());
      if (!validUrl.ok) {
        failCount += 1;
        setBulkStatusById((prev) => ({ ...prev, [target.id]: 'error' }));
        setBulkProgress({ done: i + 1, total: targets.length });
        continue;
      }

      try {
        const res = await generateQuestionAudioSrtClient({
          promptAudioUrl: validUrl.value,
          locale,
          promptHint: target.prompt.trim() || undefined,
          interviewId,
          questionId: target.id,
        });
        working = working.map((q) =>
          q.id === target.id
            ? {
                ...q,
                promptAudioSrt: res.srt,
                ...(res.cacheKey ? { promptAudioCacheKey: res.cacheKey } : {}),
              }
            : q,
        );
        onChangeRef.current([...working]);
        okCount += 1;
        setBulkStatusById((prev) => ({ ...prev, [target.id]: 'done' }));
      } catch {
        failCount += 1;
        setBulkStatusById((prev) => ({ ...prev, [target.id]: 'error' }));
      }

      setBulkProgress({ done: i + 1, total: targets.length });
    }

    const cancelled = bulkCancelRef.current;
    setBulkRunning(false);
    setBulkProgress(null);
    setBulkSummary(
      cancelled
        ? `Dihentikan: ${okCount} SRT selesai, ${failCount} gagal.`
        : failCount === 0
          ? `Selesai: ${okCount} SRT audio berhasil dibuat berurutan.`
          : `Selesai dengan catatan: ${okCount} berhasil, ${failCount} gagal.`,
    );
  }

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const isFiltered = Boolean(normalizedQuery || typeFilter !== 'all');
  const visibleQuestions = questions
    .map((question, index) => ({ question, index }))
    .filter(({ question }) => {
      if (typeFilter === 'active' && question.disabled) return false;
      if (typeFilter === 'disabled' && !question.disabled) return false;
      if ((typeFilter === 'open' || typeFilter === 'binary') && question.type !== typeFilter) {
        return false;
      }
      if (!normalizedQuery) return true;
      return (
        question.prompt.toLowerCase().includes(normalizedQuery) ||
        question.id.toLowerCase().includes(normalizedQuery) ||
        question.helper.toLowerCase().includes(normalizedQuery)
      );
    });

  const activeCount = questions.filter((q) => !q.disabled).length;
  const audioQuestions = questions.filter((q) => Boolean(q.promptAudioUrl.trim()));
  const missingSrtQuestions = audioQuestions.filter((q) => !q.promptAudioSrt?.trim());
  const bulkTargets = missingSrtQuestions.length > 0 ? missingSrtQuestions : audioQuestions;

  const allVisibleSelected =
    visibleQuestions.length > 0 &&
    visibleQuestions.every(({ question }) => selectedSet.has(question.id));
  const selectedQuestions = questions.filter((q) => selectedSet.has(q.id));
  const selectedActiveCount = selectedQuestions.filter((q) => !q.disabled).length;
  const selectedInactiveCount = selectedQuestions.filter((q) => Boolean(q.disabled)).length;

  const editingIndex = editingQuestionId
    ? questions.findIndex((q) => q.id === editingQuestionId)
    : -1;
  const editingQuestion = editingIndex >= 0 ? (questions[editingIndex] ?? null) : null;

  return (
    <GroupedSection
      title={
        activeCount < questions.length
          ? `Daftar Pertanyaan (${activeCount} aktif / ${questions.length})`
          : `Daftar Pertanyaan (${questions.length})`
      }
      description="Ketuk baris untuk mengubah, geser tombol kanan untuk aktif/nonaktif, atau tekan lama baris untuk pilih massal."
    >
      <QuestionListToolbar
        searchQuery={searchQuery}
        typeFilter={typeFilter}
        isFiltered={isFiltered}
        hasQuestions={questions.length > 0}
        audioCount={audioQuestions.length}
        missingSrtCount={missingSrtQuestions.length}
        bulkRunning={bulkRunning}
        bulkProgress={bulkProgress}
        selectionMode={selectionMode}
        selectedCount={selectedIds.length}
        allVisibleSelected={allVisibleSelected}
        selectedActiveCount={selectedActiveCount}
        selectedInactiveCount={selectedInactiveCount}
        onSearchChange={setSearchQuery}
        onFilterChange={setTypeFilter}
        onResetFilters={() => {
          setSearchQuery('');
          setTypeFilter('all');
        }}
        onRunBulkSrt={() => void runBulkSrt(bulkTargets)}
        onCancelBulkSrt={() => {
          bulkCancelRef.current = true;
        }}
        onStartSelection={() => setLocalSelectionMode(true)}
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
      />

      {bulkSummary ? (
        <p className="px-2.5 text-xs text-muted-foreground sm:px-3.5" role="status">
          {bulkSummary}
        </p>
      ) : null}

      <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
        <SortableContext
          items={visibleQuestions.map(({ question }) => question.id)}
          strategy={verticalListSortingStrategy}
        >
          <GroupedList>
            {visibleQuestions.length === 0 ? (
              <GroupedListItem className="flex flex-wrap items-center justify-between gap-3 py-6">
                <p className="text-sm text-muted-foreground">
                  Tidak ada pertanyaan yang cocok dengan kata kunci pencarian.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery('');
                    setTypeFilter('all');
                  }}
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
                  bulkStatus={bulkStatusById[q.id] ?? 'idle'}
                  onOpenEditor={() => setEditingQuestionId(q.id)}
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
        </SortableContext>
      </DndContext>

      <QuestionEditorDialog
        key={editingQuestion?.id ?? 'closed'}
        open={editingQuestion !== null}
        onOpenChange={(open) => {
          if (!open) setEditingQuestionId(null);
        }}
        interviewId={interviewId}
        locale={locale}
        question={editingQuestion}
        index={editingIndex}
        questions={questions}
        targetLabel={targetLabel}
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
