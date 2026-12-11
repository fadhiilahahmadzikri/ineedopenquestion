'use client';

import { INTERVIEW_FIELD_LIMITS, type SkepticismMode } from '@/entities/interview';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Checkbox } from '@/shared/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import { ScrubField } from '@/shared/ui/scrub-field';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
import { Textarea } from '@/shared/ui/textarea';
import { TopperSelectField, type TopperSelectOption } from '@/shared/ui/topper-select';
import { SettingToggleRow } from '@/shared/ui/topper-setting-rows';
import { END_NODE_ID, type BuilderQuestion } from '../model/builder';
import { DecisionBranchEditor } from './DecisionBranchEditor';
import { QuestionAudioField } from './QuestionAudioField';

interface QuestionEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  interviewId?: string;
  locale?: 'id-ID' | 'en-US';
  skepticismMode?: SkepticismMode;
  question: BuilderQuestion | null;
  index: number;
  questions: BuilderQuestion[];
  targetLabel: (targetId: string) => string;
  onPatch: (patch: Partial<BuilderQuestion>) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

export function QuestionEditorDialog({
  open,
  onOpenChange,
  interviewId,
  locale = 'id-ID',
  skepticismMode = 'global',
  question: q,
  index: idx,
  questions,
  targetLabel,
  onPatch,
  getError,
  onTouchField,
}: QuestionEditorDialogProps) {
  if (!q) return null;

  const promptError = getError?.(`questions.${idx}.prompt`);
  const audioError = getError?.(`questions.${idx}.promptAudioUrl`);
  const nextError = getError?.(`questions.${idx}.next`);
  const helperError = getError?.(`questions.${idx}.helper`);
  const maxSecondsError = getError?.(`questions.${idx}.maxAnswerSeconds`);

  const targetOptions: TopperSelectOption[] = [
    ...questions
      .filter((other) => other.id !== q.id)
      .map((other) => ({
        value: other.id,
        label: targetLabel(other.id),
      })),
    {
      value: END_NODE_ID,
      label: 'Selesai (Halaman Terima Kasih)',
      description: 'Mengakhiri wawancara dan menampilkan layar penutup.',
    },
  ];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        flush
        className="max-h-[88vh] sm:max-w-2xl"
        cardClassName="bg-background/95"
      >
        <DialogHeader className="border-b border-border/60 bg-card px-4 py-3.5 pr-12 sm:px-5 sm:py-4">
          <div className="flex items-center gap-3.5">
            <SkeuomorphicShelter size="lg">{idx + 1}</SkeuomorphicShelter>
            <div className="min-w-0 flex-1 space-y-0.5">
              <DialogTitle className="text-base">Ubah Pertanyaan</DialogTitle>
              <DialogDescription>Atur detail pertanyaan ini.</DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-5">
          <GroupedSection
            title="Pertanyaan & Audio"
            action={
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="squircleNeutral">{q.id}</Badge>
                <Badge variant={q.type === 'open' ? 'squircleSky' : 'squircleViolet'}>
                  {q.type === 'open' ? 'Membutuhkan suara' : 'Membutuhkan pilihan'}
                </Badge>
                {q.disabled ? <Badge variant="squircleNeutral">Nonaktif</Badge> : null}
              </div>
            }
          >
            <GroupedList>
              <GroupedListItem className="space-y-4">
                <Field data-invalid={Boolean(promptError)}>
                  <FieldLabel htmlFor={`q-prompt-${q.id}`}>Teks Pertanyaan</FieldLabel>
                  <Textarea
                    id={`q-prompt-${q.id}`}
                    rows={3}
                    placeholder="Contoh: Bagaimana pengalaman Anda menggunakan layanan ini?"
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
                  onSrtChange={(nextSrt) => onPatch({ promptAudioSrt: nextSrt })}
                  onBlur={() => onTouchField?.(`questions.${idx}.promptAudioUrl`)}
                />
              </GroupedListItem>
            </GroupedList>
          </GroupedSection>

          <GroupedSection title="Alur Pertanyaan">
            <GroupedList>
              <GroupedListItem>
                {q.type === 'open' ? (
                  <Field data-invalid={Boolean(nextError)} className="w-full">
                    <FieldLabel htmlFor={`q-next-${q.id}`}>Setelah terjawab, lanjut ke</FieldLabel>
                    <TopperSelectField
                      id={`q-next-${q.id}`}
                      drawerTitle="Langkah Berikutnya"
                      drawerDescription="Pilih pertanyaan tujuan setelah jawaban tersimpan."
                      value={q.next}
                      options={targetOptions}
                      placeholder={targetLabel(q.next)}
                      invalid={Boolean(nextError)}
                      stacked
                      onValueChange={(value) => {
                        onPatch({ next: value });
                        onTouchField?.(`questions.${idx}.next`);
                      }}
                      onBlur={() => onTouchField?.(`questions.${idx}.next`)}
                    />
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
              </GroupedListItem>
            </GroupedList>
          </GroupedSection>

          <GroupedSection title="Pengaturan Tambahan">
            <GroupedList>
              <SettingToggleRow
                title="Status pertanyaan"
                description={
                  q.disabled
                    ? 'Nonaktif: dilewati otomatis saat responden mengisi wawancara.'
                    : 'Aktif: ditampilkan kepada responden sesuai alur.'
                }
                checked={!q.disabled}
                ariaLabel="Aktifkan pertanyaan ini dalam alur wawancara"
                onCheckedChange={(checked) => onPatch({ disabled: checked ? undefined : true })}
              />

              <GroupedListItem className="space-y-3">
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

                {q.type === 'open' ? (
                  <label className="flex cursor-pointer items-center gap-2 pt-0.5 text-sm text-foreground">
                    <Checkbox
                      checked={q.optional}
                      onCheckedChange={(c) => onPatch({ optional: c === true })}
                    />
                    <span>Pertanyaan boleh dilewati narasumber</span>
                  </label>
                ) : null}
              </GroupedListItem>

              {q.type === 'open' && skepticismMode === 'per_question' ? (
                <SettingToggleRow
                  title="Cek apakah sudah dijawab sebelumnya"
                  description="Tampilkan konfirmasi cepat setelah audio pertanyaan ini selesai diputar."
                  checked={Boolean(q.skepticismEnabled)}
                  ariaLabel="Aktifkan cek jawaban sebelumnya pada pertanyaan ini"
                  onCheckedChange={(checked) =>
                    onPatch({ skepticismEnabled: checked ? true : undefined })
                  }
                />
              ) : null}

              {q.type === 'open' ? (
                <GroupedListItem>
                  <Field data-invalid={Boolean(maxSecondsError)}>
                    <ScrubField
                      id={`q-max-sec-${q.id}`}
                      label="Batas waktu rekam"
                      suffix="dtk"
                      value={q.maxAnswerSeconds}
                      defaultValue={INTERVIEW_FIELD_LIMITS.DEFAULT_MAX_ANSWER_SECONDS}
                      min={INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN}
                      max={INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX}
                      step={1}
                      coarseMultiplier={10}
                      fineMultiplier={1}
                      sensitivity={3}
                      invalid={Boolean(maxSecondsError)}
                      onChange={(next) => onPatch({ maxAnswerSeconds: next })}
                      onBlur={() => onTouchField?.(`questions.${idx}.maxAnswerSeconds`)}
                      className="w-full"
                    />
                    <FieldError
                      errors={maxSecondsError ? [{ message: maxSecondsError }] : undefined}
                    />
                  </Field>
                </GroupedListItem>
              ) : null}
            </GroupedList>
          </GroupedSection>
        </div>

        <DialogFooter className="items-center justify-end">
          <Button type="button" onClick={() => onOpenChange(false)}>
            Selesai
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
