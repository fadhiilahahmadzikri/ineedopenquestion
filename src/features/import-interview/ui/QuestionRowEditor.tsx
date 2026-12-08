'use client';

import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronDownIcon,
  ChevronUpIcon,
  Trash2Icon,
  Volume2Icon,
} from 'lucide-react';
import { INTERVIEW_FIELD_LIMITS } from '@/entities/interview';
import { formatNumberInput, parseNumberInput } from '@/shared/model';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shared/ui/accordion';
import { ActionIconButton } from '@/shared/ui/action-icon-button';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { GroupedListItem } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Textarea } from '@/shared/ui/textarea';
import { END_NODE_ID, type BuilderQuestion } from '../model/builder';
import { DecisionBranchEditor } from './DecisionBranchEditor';
import { QuestionAudioField } from './QuestionAudioField';

interface QuestionRowEditorProps {
  interviewId?: string;
  locale?: 'id-ID' | 'en-US';
  question: BuilderQuestion;
  index: number;
  questions: BuilderQuestion[];
  isExpanded: boolean;
  isFiltered: boolean;
  targetLabel: (targetId: string) => string;
  onToggleExpand: () => void;
  onMove: (dir: -1 | 1) => void;
  onRequestDelete: () => void;
  onPatch: (patch: Partial<BuilderQuestion>) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

export function QuestionRowEditor({
  interviewId,
  locale = 'id-ID',
  question: q,
  index: idx,
  questions,
  isExpanded,
  isFiltered,
  targetLabel,
  onToggleExpand,
  onMove,
  onRequestDelete,
  onPatch,
  getError,
  onTouchField,
}: QuestionRowEditorProps) {
  const preview = q.prompt.trim() || '(Pertanyaan belum ditulis)';
  const promptError = getError?.(`questions.${idx}.prompt`);
  const audioError = getError?.(`questions.${idx}.promptAudioUrl`);
  const nextError = getError?.(`questions.${idx}.next`);
  const helperError = getError?.(`questions.${idx}.helper`);
  const maxSecondsError = getError?.(`questions.${idx}.maxAnswerSeconds`);
  const hasBranchError = Boolean(
    getError?.(`questions.${idx}.positiveLabel`) ||
      getError?.(`questions.${idx}.positiveNext`) ||
      getError?.(`questions.${idx}.negativeLabel`) ||
      getError?.(`questions.${idx}.negativeNext`),
  );
  const hasRowError = Boolean(
    promptError || audioError || nextError || helperError || maxSecondsError || hasBranchError,
  );

  return (
    <GroupedListItem
      interactive={!isExpanded}
      className={hasRowError ? 'ring-1 ring-inset ring-destructive/40' : undefined}
    >
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          aria-expanded={isExpanded}
          onClick={onToggleExpand}
          className="flex min-w-0 flex-1 items-center gap-3 text-left"
        >
          <span className="w-7 shrink-0 font-mono text-xs text-muted-foreground">#{idx + 1}</span>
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
              {hasRowError ? (
                <>
                  <span>·</span>
                  <span className="font-medium text-destructive">Perlu perbaikan</span>
                </>
              ) : null}
            </p>
          </div>
        </button>

        <div className="flex shrink-0 items-center gap-0.5">
          <ActionIconButton
            label="Naikkan urutan"
            disabled={isFiltered || idx === 0}
            onClick={() => onMove(-1)}
            icon={<ArrowUpIcon className="size-4" aria-hidden="true" />}
          />
          <ActionIconButton
            label="Turunkan urutan"
            disabled={isFiltered || idx === questions.length - 1}
            onClick={() => onMove(1)}
            icon={<ArrowDownIcon className="size-4" aria-hidden="true" />}
          />
          <ActionIconButton
            label={isExpanded ? 'Tutup editor pertanyaan' : 'Ubah pertanyaan'}
            onClick={onToggleExpand}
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
            onClick={onRequestDelete}
            className="text-muted-foreground hover:text-destructive"
            icon={<Trash2Icon className="size-4" aria-hidden="true" />}
          />
        </div>
      </div>

      {isExpanded && (
        <div className="mt-4 space-y-4 border-t border-border/50 pt-4">
          <Field data-invalid={Boolean(promptError)}>
            <FieldLabel htmlFor={`q-prompt-${q.id}`}>Teks Pertanyaan</FieldLabel>
            <Textarea
              id={`q-prompt-${q.id}`}
              rows={2}
              placeholder="Tulis pertanyaan atau pernyataan yang akan ditampilkan..."
              value={q.prompt}
              aria-invalid={Boolean(promptError) || undefined}
              onChange={(e) => onPatch({ prompt: e.target.value })}
              onBlur={() => onTouchField?.(`questions.${idx}.prompt`)}
            />
            <FieldError errors={promptError ? [{ message: promptError }] : undefined} />
          </Field>

          <QuestionAudioField
            interviewId={interviewId}
            locale={locale}
            questionId={q.id}
            questionPrompt={q.prompt}
            value={q.promptAudioUrl}
            srtValue={q.promptAudioSrt ?? ''}
            cacheKeyValue={q.promptAudioCacheKey ?? ''}
            error={audioError}
            onChange={(nextUrl) =>
              onPatch({
                promptAudioUrl: nextUrl,
                ...(nextUrl.trim() !== q.promptAudioUrl.trim()
                  ? { promptAudioSrt: '', promptAudioCacheKey: '' }
                  : {}),
              })
            }
            onSrtGenerated={(next) =>
              onPatch({
                promptAudioSrt: next.srt,
                ...(next.cacheKey ? { promptAudioCacheKey: next.cacheKey } : {}),
              })
            }
            onBlur={() => onTouchField?.(`questions.${idx}.promptAudioUrl`)}
          />

          {q.type === 'open' ? (
            <Field data-invalid={Boolean(nextError)} className="sm:w-80">
              <FieldLabel>Setelah terjawab, lanjut ke</FieldLabel>
              <Select
                value={q.next}
                onValueChange={(value) => {
                  if (value) {
                    onPatch({ next: value });
                    onTouchField?.(`questions.${idx}.next`);
                  }
                }}
              >
                <SelectTrigger className="w-full" aria-invalid={Boolean(nextError) || undefined}>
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
              <FieldError errors={nextError ? [{ message: nextError }] : undefined} />
            </Field>
          ) : (
            <DecisionBranchEditor
              question={q}
              questionIndex={idx}
              allQuestions={questions}
              targetLabel={targetLabel}
              onPatch={onPatch}
              getError={getError}
              onTouchField={onTouchField}
            />
          )}

          <Accordion defaultValue={helperError || maxSecondsError ? ['advanced'] : undefined}>
            <AccordionItem value="advanced" className="border-b-0">
              <AccordionTrigger className="py-1.5 text-xs text-muted-foreground">
                <span>
                  Pengaturan Tambahan Pertanyaan
                  {helperError || maxSecondsError ? (
                    <span className="ml-2 text-destructive">Perlu perbaikan</span>
                  ) : null}
                </span>
              </AccordionTrigger>
              <AccordionContent className="flex flex-col gap-3 pt-2">
                <Field data-invalid={Boolean(helperError)}>
                  <FieldLabel htmlFor={`q-helper-${q.id}`}>Petunjuk singkat (opsional)</FieldLabel>
                  <Input
                    id={`q-helper-${q.id}`}
                    placeholder="Contoh: Sebutkan 1-2 hal paling berkesan"
                    value={q.helper}
                    aria-invalid={Boolean(helperError) || undefined}
                    onChange={(e) => onPatch({ helper: e.target.value })}
                    onBlur={() => onTouchField?.(`questions.${idx}.helper`)}
                  />
                  <FieldError errors={helperError ? [{ message: helperError }] : undefined} />
                </Field>
                {q.type === 'open' && (
                  <div className="flex flex-wrap items-start gap-4">
                    <label className="flex cursor-pointer items-center gap-2 pt-2 text-xs">
                      <Checkbox
                        checked={q.optional}
                        onCheckedChange={(c) => onPatch({ optional: c === true })}
                      />
                      <span>Pertanyaan boleh dilewati narasumber</span>
                    </label>
                    <Field data-invalid={Boolean(maxSecondsError)} className="w-fit">
                      <FieldLabel
                        htmlFor={`q-max-sec-${q.id}`}
                        className="text-xs text-muted-foreground"
                      >
                        Batas waktu rekam (detik):
                      </FieldLabel>
                      <Input
                        id={`q-max-sec-${q.id}`}
                        type="number"
                        min={INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN}
                        max={INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX}
                        className="w-24"
                        aria-invalid={Boolean(maxSecondsError) || undefined}
                        value={formatNumberInput(q.maxAnswerSeconds)}
                        onChange={(e) =>
                          onPatch({
                            maxAnswerSeconds: parseNumberInput(e.target.value),
                          })
                        }
                        onBlur={() => onTouchField?.(`questions.${idx}.maxAnswerSeconds`)}
                      />
                      <FieldError
                        errors={maxSecondsError ? [{ message: maxSecondsError }] : undefined}
                      />
                    </Field>
                  </div>
                )}
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </div>
      )}
    </GroupedListItem>
  );
}
