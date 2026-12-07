'use client';

import { useState } from 'react';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  GitBranchIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
  Volume2Icon,
  XIcon,
} from 'lucide-react';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shared/ui/accordion';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field, FieldLabel } from '@/shared/ui/field';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Textarea } from '@/shared/ui/textarea';
import {
  END_NODE_ID,
  nextAvailableQuestionId,
  type BuilderQuestion,
} from '../model/builder';
import { DecisionBranchEditor } from './DecisionBranchEditor';
import { QuestionAudioField } from './QuestionAudioField';

interface QuestionListEditorProps {
  questions: BuilderQuestion[];
  defaultMaxAnswerSeconds: number;
  onChange: (next: BuilderQuestion[]) => void;
}

const TYPE_FILTER_LABELS: Record<'all' | 'open' | 'binary', string> = {
  all: 'Semua tipe',
  open: 'Pertanyaan Suara',
  binary: 'Pilihan Ya / Tidak',
};

export function QuestionListEditor({
  questions,
  defaultMaxAnswerSeconds,
  onChange,
}: QuestionListEditorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'open' | 'binary'>('all');
  const [expandedId, setExpandedId] = useState<string | null>(() =>
    questions.length <= 2 ? (questions[0]?.id ?? null) : null,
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
    if (expandedId === removedId) {
      setExpandedId(null);
    }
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
          visibleQuestions.map(({ question: q, index: idx }) => {
            const isExpanded = expandedId === q.id;
            const preview = q.prompt.trim() || '(Pertanyaan belum ditulis)';

            return (
              <GroupedListItem key={q.id} interactive={!isExpanded}>
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    aria-expanded={isExpanded}
                    onClick={() => setExpandedId(isExpanded ? null : q.id)}
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                  >
                    <span className="w-7 shrink-0 font-mono text-xs text-muted-foreground">
                      #{idx + 1}
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="truncate text-sm font-medium text-foreground">{preview}</p>
                      <p className="flex items-center gap-2 text-xs text-muted-foreground">
                        <span className="font-mono">{q.id}</span>
                        <span>·</span>
                        <span>{q.type === 'binary' ? 'Pilihan Ya/Tidak' : 'Pertanyaan Suara'}</span>
                        {q.promptAudioUrl.trim() ? (
                          <>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              <Volume2Icon className="size-3" aria-hidden="true" />
                              Audio
                            </span>
                          </>
                        ) : null}
                      </p>
                    </div>
                  </button>

                  <div className="flex shrink-0 items-center gap-0.5">
                    <ActionIconButton
                      label="Naikkan urutan"
                      disabled={isFiltered || idx === 0}
                      onClick={() => moveAt(idx, -1)}
                      icon={<ArrowUpIcon className="size-4" aria-hidden="true" />}
                    />
                    <ActionIconButton
                      label="Turunkan urutan"
                      disabled={isFiltered || idx === questions.length - 1}
                      onClick={() => moveAt(idx, 1)}
                      icon={<ArrowDownIcon className="size-4" aria-hidden="true" />}
                    />
                    <ActionIconButton
                      label={isExpanded ? 'Tutup editor pertanyaan' : 'Ubah pertanyaan'}
                      onClick={() => setExpandedId(isExpanded ? null : q.id)}
                      icon={
                        isExpanded ? (
                          <ChevronUpIcon className="size-4" aria-hidden="true" />
                        ) : (
                          <ChevronDownIcon className="size-4" aria-hidden="true" />
                        )
                      }
                    />
                    <ActionIconButton
                      label="Hapus pertanyaan"
                      disabled={questions.length <= 1}
                      onClick={() => removeAt(idx)}
                      className="text-muted-foreground hover:text-destructive"
                      icon={<Trash2Icon className="size-4" aria-hidden="true" />}
                    />
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-4 space-y-4 border-t border-border/50 pt-4">
                    <Field>
                      <FieldLabel htmlFor={`q-prompt-${q.id}`}>Teks Pertanyaan</FieldLabel>
                      <Textarea
                        id={`q-prompt-${q.id}`}
                        rows={2}
                        placeholder="Tulis pertanyaan atau pernyataan yang akan ditampilkan..."
                        value={q.prompt}
                        onChange={(e) => updateAt(idx, { prompt: e.target.value })}
                      />
                    </Field>

                    <QuestionAudioField
                      questionId={q.id}
                      value={q.promptAudioUrl}
                      onChange={(nextUrl) => updateAt(idx, { promptAudioUrl: nextUrl })}
                    />

                    {q.type === 'open' ? (
                      <Field className="sm:w-80">
                        <FieldLabel>Setelah terjawab, lanjut ke</FieldLabel>
                        <Select
                          value={q.next}
                          onValueChange={(value) => {
                            if (value) updateAt(idx, { next: value });
                          }}
                        >
                          <SelectTrigger className="w-full">
                            <SelectValue>{targetLabel(q.next)}</SelectValue>
                          </SelectTrigger>
                          <SelectContent>
                            {questions
                              .filter((other) => other.id !== q.id)
                              .map((other) => (
                                <SelectItem key={other.id} value={other.id}>
                                  {targetLabel(other.id)}
                                </SelectItem>
                              ))}
                            <SelectItem value={END_NODE_ID}>
                              Selesai (Halaman Terima Kasih)
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </Field>
                    ) : (
                      <DecisionBranchEditor
                        question={q}
                        allQuestions={questions}
                        targetLabel={targetLabel}
                        onPatch={(patch) => updateAt(idx, patch)}
                      />
                    )}

                    <Accordion>
                      <AccordionItem value="advanced" className="border-b-0">
                        <AccordionTrigger className="py-1.5 text-xs text-muted-foreground">
                          Pengaturan Tambahan Pertanyaan
                        </AccordionTrigger>
                        <AccordionContent className="flex flex-col gap-3 pt-2">
                          <Field>
                            <FieldLabel htmlFor={`q-helper-${q.id}`}>
                              Petunjuk singkat (opsional)
                            </FieldLabel>
                            <Input
                              id={`q-helper-${q.id}`}
                              placeholder="Contoh: Sebutkan 1–2 hal paling berkesan"
                              value={q.helper}
                              onChange={(e) => updateAt(idx, { helper: e.target.value })}
                            />
                          </Field>
                          {q.type === 'open' && (
                            <div className="flex flex-wrap items-center gap-4">
                              <label className="flex cursor-pointer items-center gap-2 text-xs">
                                <Checkbox
                                  checked={q.optional}
                                  onCheckedChange={(c) => updateAt(idx, { optional: c === true })}
                                />
                                <span>Pertanyaan boleh dilewati narasumber</span>
                              </label>
                              <div className="flex items-center gap-2">
                                <span className="text-xs text-muted-foreground">
                                  Batas waktu rekam (detik):
                                </span>
                                <Input
                                  type="number"
                                  min={10}
                                  max={300}
                                  className="w-24"
                                  value={q.maxAnswerSeconds}
                                  onChange={(e) =>
                                    updateAt(idx, {
                                      maxAnswerSeconds: Math.min(
                                        300,
                                        Math.max(10, Number.parseInt(e.target.value, 10) || 60),
                                      ),
                                    })
                                  }
                                />
                              </div>
                            </div>
                          )}
                        </AccordionContent>
                      </AccordionItem>
                    </Accordion>
                  </div>
                )}
              </GroupedListItem>
            );
          })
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
    </GroupedSection>
  );
}
