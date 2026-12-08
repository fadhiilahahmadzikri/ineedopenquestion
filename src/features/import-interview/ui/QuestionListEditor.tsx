'use client';

import { useState } from 'react';
import { GitBranchIcon, PlusIcon, SearchIcon, XIcon } from 'lucide-react';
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
import {
  END_NODE_ID,
  nextAvailableQuestionId,
  type BuilderQuestion,
} from '../model/builder';
import { QuestionRowEditor } from './QuestionRowEditor';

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
  open: 'Pertanyaan Suara',
  binary: 'Pilihan Ya / Tidak',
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
  const [expandedId, setExpandedId] = useState<string | null>(() =>
    questions.length <= 2 ? (questions[0]?.id ?? null) : null,
  );
  const [deleteTargetIndex, setDeleteTargetIndex] = useState<number | null>(null);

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
    setExpandedId(newId);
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
    if (expandedId === removedId) {
      setExpandedId(null);
    }
    setDeleteTargetIndex(null);
  }

  function moveAt(idx: number, dir: -1 | 1) {
    const target = idx + dir;
    if (target < 0 || target >= questions.length) return;
    const clone = [...questions];
    const [picked] = clone.splice(idx, 1);
    if (!picked) return;
    clone.splice(target, 0, picked);
    onChange(clone);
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

  return (
    <GroupedSection
      title={`Daftar Pertanyaan (${questions.length})`}
      description="Ketuk salah satu pertanyaan untuk mengubah isi, audio, atau alur lanjutannya."
    >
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
          <SelectTrigger className="w-44" aria-label="Filter tipe pertanyaan">
            <SelectValue>{TYPE_FILTER_LABELS[typeFilter]}</SelectValue>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Semua tipe</SelectItem>
            <SelectItem value="open">Pertanyaan Suara</SelectItem>
            <SelectItem value="binary">Pilihan Ya / Tidak</SelectItem>
          </SelectContent>
        </Select>

        {isFiltered && (
          <ActionIconButton
            label="Reset pencarian pertanyaan"
            onClick={() => {
              setSearchQuery('');
              setTypeFilter('all');
            }}
            icon={<XIcon className="size-4" aria-hidden="true" />}
          />
        )}
      </div>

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
          visibleQuestions.map(({ question: q, index: idx }) => (
            <QuestionRowEditor
              key={q.id}
              interviewId={interviewId}
              locale={locale}
              question={q}
              index={idx}
              questions={questions}
              isExpanded={expandedId === q.id}
              isFiltered={isFiltered}
              targetLabel={targetLabel}
              onToggleExpand={() => setExpandedId(expandedId === q.id ? null : q.id)}
              onMove={(dir) => moveAt(idx, dir)}
              onRequestDelete={() => setDeleteTargetIndex(idx)}
              onPatch={(patch) => updateAt(idx, patch)}
              getError={getError}
              onTouchField={onTouchField}
            />
          ))
        )}

        <div className="grid grid-cols-1 gap-[2px] bg-border/40 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => addQuestion('open')}
            className="flex h-12 items-center justify-center gap-2 bg-card px-4 text-sm font-medium text-muted-foreground transition-colors outline-none hover:bg-accent/55 hover:text-foreground focus-visible:bg-accent/55 focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <PlusIcon className="size-4" aria-hidden="true" />
            Pertanyaan Suara
          </button>
          <button
            type="button"
            onClick={() => addQuestion('binary')}
            className="flex h-12 items-center justify-center gap-2 bg-card px-4 text-sm font-medium text-muted-foreground transition-colors outline-none hover:bg-accent/55 hover:text-foreground focus-visible:bg-accent/55 focus-visible:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
          >
            <GitBranchIcon className="size-4" aria-hidden="true" />
            Pilihan Keputusan
          </button>
        </div>
      </GroupedList>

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
