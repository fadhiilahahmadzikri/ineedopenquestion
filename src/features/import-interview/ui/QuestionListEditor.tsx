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
import {
  GitBranchIcon,
  PlusIcon,
  SearchIcon,
  SparklesIcon,
  SquareIcon,
  XIcon,
} from 'lucide-react';
import { validateQuestionAudioUrl } from '@/entities/interview';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { Button } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Spinner } from '@/shared/ui/spinner';
import { generateQuestionAudioSrtClient } from '../api/interview.client';
import {
  END_NODE_ID,
  nextAvailableQuestionId,
  type BuilderQuestion,
} from '../model/builder';
import { QuestionEditorDialog } from './QuestionEditorDialog';
import { QuestionRowEditor, type QuestionBulkSrtStatus } from './QuestionRowEditor';

interface QuestionListEditorProps {
  interviewId?: string;
  locale?: 'id-ID' | 'en-US';
  questions: BuilderQuestion[];
  defaultMaxAnswerSeconds: number;
  onChange: (next: BuilderQuestion[]) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
  onQuestionRemoved?: (index: number) => void;
}

const TYPE_FILTER_LABELS: Record<'all' | 'open' | 'binary', string> = {
  all: 'Semua tipe',
  open: 'Membutuhkan suara',
  binary: 'Membutuhkan pilihan',
};

export function QuestionListEditor({
  interviewId,
  locale = 'id-ID',
  questions,
  defaultMaxAnswerSeconds,
  onChange,
  getError,
  onTouchField,
  onQuestionRemoved,
}: QuestionListEditorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'open' | 'binary'>('all');
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [deleteTargetIndex, setDeleteTargetIndex] = useState<number | null>(null);
  const [bulkStatusById, setBulkStatusById] = useState<Record<string, QuestionBulkSrtStatus>>({});
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);
  const [bulkSummary, setBulkSummary] = useState<string | null>(null);
  const bulkCancelRef = useRef(false);
  const onChangeRef = useRef(onChange);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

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
      questions.map((item, i) => (i === idx ? ({ ...item, ...patch } as BuilderQuestion) : item)),
    );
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
    if (editingQuestionId === removedId) {
      setEditingQuestionId(null);
    }
    setDeleteTargetIndex(null);
  }

  function handleDragEnd(event: DragEndEvent) {
    if (isFiltered || bulkRunning) return;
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
      if (typeFilter !== 'all' && question.type !== typeFilter) return false;
      if (!normalizedQuery) return true;
      return (
        question.prompt.toLowerCase().includes(normalizedQuery) ||
        question.id.toLowerCase().includes(normalizedQuery) ||
        question.helper.toLowerCase().includes(normalizedQuery)
      );
    });

  const audioQuestions = questions.filter((q) => Boolean(q.promptAudioUrl.trim()));
  const missingSrtQuestions = audioQuestions.filter((q) => !q.promptAudioSrt?.trim());
  const bulkTargets =
    missingSrtQuestions.length > 0 ? missingSrtQuestions : audioQuestions;

  const editingIndex = editingQuestionId
    ? questions.findIndex((q) => q.id === editingQuestionId)
    : -1;
  const editingQuestion = editingIndex >= 0 ? (questions[editingIndex] ?? null) : null;

  return (
    <GroupedSection
      title={`Daftar Pertanyaan (${questions.length})`}
      description="Ketuk baris untuk mengubah isi dalam modal, atau seret pegangan kanan untuk menyusun urutan."
    >
      <div className="flex flex-wrap items-center justify-between gap-2.5 px-2.5 pt-0.5 pb-1.5 sm:px-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative min-w-52 flex-1 sm:max-w-xs">
            <SearchIcon
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari pertanyaan atau ID…"
              className="pl-10"
              aria-label="Cari pertanyaan wawancara"
            />
          </div>

          <Select
            value={typeFilter}
            onValueChange={(value) => {
              if (value === 'all' || value === 'open' || value === 'binary') {
                setTypeFilter(value);
              }
            }}
          >
            <SelectTrigger className="w-48" aria-label="Filter tipe pertanyaan">
              <SelectValue>{TYPE_FILTER_LABELS[typeFilter]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua tipe</SelectItem>
              <SelectItem value="open">Membutuhkan suara</SelectItem>
              <SelectItem value="binary">Membutuhkan pilihan</SelectItem>
            </SelectContent>
          </Select>

          {isFiltered ? (
            <ActionIconButton
              label="Reset pencarian pertanyaan"
              onClick={() => {
                setSearchQuery('');
                setTypeFilter('all');
              }}
              icon={<XIcon className="size-4" aria-hidden="true" />}
            />
          ) : null}
        </div>

        {audioQuestions.length > 0 ? (
          <div className="flex items-center gap-2">
            {bulkRunning ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  bulkCancelRef.current = true;
                }}
              >
                <Spinner className="size-3.5" />
                <SquareIcon className="size-3" aria-hidden="true" />
                Batalkan ({bulkProgress?.done ?? 0}/{bulkProgress?.total ?? 0})
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void runBulkSrt(bulkTargets)}
              >
                <SparklesIcon className="size-3.5" aria-hidden="true" />
                {missingSrtQuestions.length > 0
                  ? `Buat SRT Massal (${missingSrtQuestions.length})`
                  : `Buat Ulang SRT (${audioQuestions.length})`}
              </Button>
            )}
          </div>
        ) : null}
      </div>

      {bulkSummary ? (
        <p className="text-xs text-muted-foreground" role="status">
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
                  dragDisabled={isFiltered || bulkRunning}
                  bulkStatus={bulkStatusById[q.id] ?? 'idle'}
                  onOpenEditor={() => setEditingQuestionId(q.id)}
                  onRequestDelete={() => setDeleteTargetIndex(idx)}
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
        onConfirm={() => {
          if (deleteTargetIndex !== null) {
            removeAt(deleteTargetIndex);
          }
        }}
      />
    </GroupedSection>
  );
}
