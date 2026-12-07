'use client';

import { ArrowDownIcon, ArrowUpIcon, GitBranchIcon, MessageSquareIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/ui/accordion';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field, FieldLabel } from '@/shared/ui/field';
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

interface QuestionListEditorProps {
  questions: BuilderQuestion[];
  defaultMaxAnswerSeconds: number;
  onChange: (next: BuilderQuestion[]) => void;
}

export function QuestionListEditor({
  questions,
  defaultMaxAnswerSeconds,
  onChange,
}: QuestionListEditorProps) {
  function targetLabel(targetId: string): string {
    if (targetId === END_NODE_ID) return 'Selesai (Halaman Terima Kasih)';
    const idx = questions.findIndex((q) => q.id === targetId);
    if (idx === -1) return 'Selesai';
    const preview = questions[idx]?.prompt.trim() || '(Belum ditulis)';
    return `Pertanyaan ${idx + 1}: ${preview.slice(0, 36)}${preview.length > 36 ? '…' : ''}`;
  }

  function updateAt(idx: number, patch: Partial<BuilderQuestion>) {
    onChange(
      questions.map((item, i) => (i === idx ? ({ ...item, ...patch } as BuilderQuestion) : item)),
    );
  }

  function addQuestion(kind: 'open' | 'binary') {
    const newId = nextAvailableQuestionId(questions);
    const updatedPrev = questions.map((q, idx) => {
      if (idx !== questions.length - 1) return q;
      if (q.type === 'open' && q.next === END_NODE_ID) {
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
            optional: false,
            maxAnswerSeconds: defaultMaxAnswerSeconds,
            next: END_NODE_ID,
          }
        : {
            id: newId,
            type: 'binary',
            prompt: '',
            helper: '',
            positiveLabel: 'Ya',
            positiveKeywords: 'ya, iya, pernah, setuju',
            positiveNext: END_NODE_ID,
            negativeLabel: 'Tidak',
            negativeKeywords: 'tidak, belum, nggak, bukan',
            negativeNext: END_NODE_ID,
          };

    onChange([...updatedPrev, added]);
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

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium">Daftar Pertanyaan ({questions.length})</p>
          <p className="text-xs text-muted-foreground">
            Tambahkan pertanyaan terbuka atau bercabang sesuai alur wawancara Anda.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => addQuestion('open')}>
            <PlusIcon data-icon="inline-start" />
            Pertanyaan Terbuka
          </Button>
          <Button type="button" variant="secondary" size="sm" onClick={() => addQuestion('binary')}>
            <GitBranchIcon data-icon="inline-start" />
            Pertanyaan Ya / Tidak
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {questions.map((q, idx) => (
          <div key={q.id} className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Badge variant="outline">Pertanyaan {idx + 1}</Badge>
                <Badge variant={q.type === 'binary' ? 'secondary' : 'default'}>
                  {q.type === 'binary' ? (
                    <>
                      <GitBranchIcon className="mr-1 size-3" />
                      Ya / Tidak (Cabang)
                    </>
                  ) : (
                    <>
                      <MessageSquareIcon className="mr-1 size-3" />
                      Jawaban Bebas
                    </>
                  )}
                </Badge>
              </div>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={idx === 0}
                  onClick={() => moveAt(idx, -1)}
                  title="Naikkan urutan"
                >
                  <ArrowUpIcon className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={idx === questions.length - 1}
                  onClick={() => moveAt(idx, 1)}
                  title="Turunkan urutan"
                >
                  <ArrowDownIcon className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={questions.length <= 1}
                  onClick={() => removeAt(idx)}
                  title="Hapus pertanyaan"
                >
                  <Trash2Icon className="size-3.5 text-destructive" />
                </Button>
              </div>
            </div>

            <Field>
              <FieldLabel htmlFor={`q-prompt-${q.id}`}>Pertanyaan untuk narasumber</FieldLabel>
              <Input
                id={`q-prompt-${q.id}`}
                required
                placeholder="Tulis pertanyaan yang akan dibacakan atau dijawab..."
                value={q.prompt}
                onChange={(e) => updateAt(idx, { prompt: e.target.value })}
              />
            </Field>

            {q.type === 'open' ? (
              <Field>
                <FieldLabel>Setelah dijawab, lanjut ke</FieldLabel>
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
                    <SelectItem value={END_NODE_ID}>Selesai (Halaman Terima Kasih)</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
                  <Field>
                    <FieldLabel htmlFor={`pos-label-${q.id}`}>Tombol Positif</FieldLabel>
                    <Input
                      id={`pos-label-${q.id}`}
                      value={q.positiveLabel}
                      onChange={(e) => updateAt(idx, { positiveLabel: e.target.value })}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Jika jawab positif, lanjut ke</FieldLabel>
                    <Select
                      value={q.positiveNext}
                      onValueChange={(value) => {
                        if (value) updateAt(idx, { positiveNext: value });
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>{targetLabel(q.positiveNext)}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {questions
                          .filter((other) => other.id !== q.id)
                          .map((other) => (
                            <SelectItem key={other.id} value={other.id}>
                              {targetLabel(other.id)}
                            </SelectItem>
                          ))}
                        <SelectItem value={END_NODE_ID}>Selesai (Halaman Terima Kasih)</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>

                <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
                  <Field>
                    <FieldLabel htmlFor={`neg-label-${q.id}`}>Tombol Negatif</FieldLabel>
                    <Input
                      id={`neg-label-${q.id}`}
                      value={q.negativeLabel}
                      onChange={(e) => updateAt(idx, { negativeLabel: e.target.value })}
                    />
                  </Field>
                  <Field>
                    <FieldLabel>Jika jawab negatif, lanjut ke</FieldLabel>
                    <Select
                      value={q.negativeNext}
                      onValueChange={(value) => {
                        if (value) updateAt(idx, { negativeNext: value });
                      }}
                    >
                      <SelectTrigger className="w-full">
                        <SelectValue>{targetLabel(q.negativeNext)}</SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {questions
                          .filter((other) => other.id !== q.id)
                          .map((other) => (
                            <SelectItem key={other.id} value={other.id}>
                              {targetLabel(other.id)}
                            </SelectItem>
                          ))}
                        <SelectItem value={END_NODE_ID}>Selesai (Halaman Terima Kasih)</SelectItem>
                      </SelectContent>
                    </Select>
                  </Field>
                </div>
              </div>
            )}

            <Accordion>
              <AccordionItem value="advanced">
                <AccordionTrigger className="py-1.5 text-xs text-muted-foreground">
                  Pengaturan Tambahan
                </AccordionTrigger>
                <AccordionContent className="flex flex-col gap-3 pt-2">
                  <Field>
                    <FieldLabel htmlFor={`q-helper-${q.id}`}>Petunjuk singkat (opsional)</FieldLabel>
                    <Input
                      id={`q-helper-${q.id}`}
                      placeholder="Contoh: Sebutkan 1–2 hal paling berkesan"
                      value={q.helper}
                      onChange={(e) => updateAt(idx, { helper: e.target.value })}
                    />
                  </Field>
                  {q.type === 'open' ? (
                    <div className="flex flex-wrap items-center gap-4">
                      <label className="flex items-center gap-2 text-xs">
                        <Checkbox
                          checked={q.optional}
                          onCheckedChange={(c) => updateAt(idx, { optional: c === true })}
                        />
                        <span>Pertanyaan boleh dilewati narasumber</span>
                      </label>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">Batas waktu rekam (detik):</span>
                        <Input
                          type="number"
                          min={10}
                          max={300}
                          className="w-20"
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
                  ) : (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field>
                        <FieldLabel htmlFor={`pos-kw-${q.id}`}>Kata kunci deteksi positif</FieldLabel>
                        <Input
                          id={`pos-kw-${q.id}`}
                          placeholder="ya, pernah, setuju"
                          value={q.positiveKeywords}
                          onChange={(e) => updateAt(idx, { positiveKeywords: e.target.value })}
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor={`neg-kw-${q.id}`}>Kata kunci deteksi negatif</FieldLabel>
                        <Input
                          id={`neg-kw-${q.id}`}
                          placeholder="tidak, belum, bukan"
                          value={q.negativeKeywords}
                          onChange={(e) => updateAt(idx, { negativeKeywords: e.target.value })}
                        />
                      </Field>
                    </div>
                  )}
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        ))}
      </div>
    </div>
  );
}
