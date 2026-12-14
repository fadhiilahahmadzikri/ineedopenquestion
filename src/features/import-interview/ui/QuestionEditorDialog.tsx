'use client';

import { useEffect, useRef, useState } from 'react';
import { INTERVIEW_FIELD_LIMITS, type SkepticismMode } from '@/entities/interview';
import { BUILDER_SEARCH_CONFIG } from '@/shared/config';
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
import {
  buildQuestionSrtUpdatePatch,
  clearQuestionSrtProvenancePatch,
} from '../model/builder-srt-provenance';
import type { QuestionModalFieldKey } from '../model/builder-unsaved-diff';
import { buildModalFieldTargetDomProps } from '../lib/builder-search-dom';
import { DecisionBranchEditor } from './DecisionBranchEditor';
import { QuestionAudioField } from './QuestionAudioField';
import { QuestionMediaField } from './QuestionMediaField';
import { QuestionPromptSyncOffer } from './QuestionPromptSyncOffer';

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
  highlightedField?: { key: QuestionModalFieldKey; nonce: number } | null;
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
  highlightedField = null,
  onPatch,
  getError,
  onTouchField,
}: QuestionEditorDialogProps) {
  const [highlightPulse, setHighlightPulse] = useState<{
    key: QuestionModalFieldKey;
    nonce: number;
  } | null>(null);
  const highlightTimerRef = useRef<number | null>(null);
  const promptInputRef = useRef<HTMLTextAreaElement | null>(null);

  const activeHighlightKey =
    open && highlightedField && highlightPulse?.nonce === highlightedField.nonce
      ? highlightPulse.key
      : null;

  useEffect(() => {
    if (!open || !highlightedField || !q) {
      return;
    }

    let cancelled = false;
    let rafId = 0;
    let attempt = 0;
    const { key: targetKey, nonce } = highlightedField;

    const tryFocusField = () => {
      if (cancelled) return;
      const el = document.querySelector<HTMLElement>(`[data-modal-field-target="${targetKey}"]`);
      if (el) {
        if (typeof el.scrollIntoView === 'function') {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        setHighlightPulse({ key: targetKey, nonce });
        if (highlightTimerRef.current !== null) {
          window.clearTimeout(highlightTimerRef.current);
        }
        highlightTimerRef.current = window.setTimeout(() => {
          highlightTimerRef.current = null;
          setHighlightPulse((curr) => (curr?.nonce === nonce ? null : curr));
        }, BUILDER_SEARCH_CONFIG.JUMP_HIGHLIGHT_DURATION_MS);
        return;
      }

      attempt += 1;
      if (attempt < BUILDER_SEARCH_CONFIG.MAX_SCROLL_ATTEMPTS) {
        rafId = requestAnimationFrame(tryFocusField);
      }
    };

    rafId = requestAnimationFrame(tryFocusField);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      if (highlightTimerRef.current !== null) {
        window.clearTimeout(highlightTimerRef.current);
        highlightTimerRef.current = null;
      }
    };
  }, [highlightedField, open, q]);

  if (!q) return null;

  const promptError = getError?.(`questions.${idx}.prompt`);
  const audioError = getError?.(`questions.${idx}.promptAudioUrl`);
  const mediaError = getError?.(`questions.${idx}.promptMedia.url`);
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
                <Field
                  data-invalid={Boolean(promptError)}
                  {...buildModalFieldTargetDomProps('prompt', activeHighlightKey)}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <FieldLabel htmlFor={`q-prompt-${q.id}`}>Teks Pertanyaan</FieldLabel>
                    <QuestionPromptSyncOffer
                      prompt={q.prompt}
                      audioUrl={q.promptAudioUrl}
                      srt={q.promptAudioSrt}
                      onApplyTranscript={(nextPrompt) => {
                        onPatch({ prompt: nextPrompt });
                        onTouchField?.(`questions.${idx}.prompt`);
                      }}
                      onKeepManual={() => {
                        requestAnimationFrame(() => promptInputRef.current?.focus());
                      }}
                    />
                  </div>
                  <Textarea
                    ref={promptInputRef}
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

                <div {...buildModalFieldTargetDomProps('promptAudioUrl', activeHighlightKey)}>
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
                          ? clearQuestionSrtProvenancePatch()
                          : {}),
                      })
                    }
                    onSrtGenerated={(next) => onPatch(buildQuestionSrtUpdatePatch(next))}
                    onSrtChange={(nextSrt) => onPatch({ promptAudioSrt: nextSrt })}
                    onSyncQuestionPrompt={(nextPrompt) => {
                      onPatch({ prompt: nextPrompt });
                      onTouchField?.(`questions.${idx}.prompt`);
                    }}
                    onBlur={() => onTouchField?.(`questions.${idx}.promptAudioUrl`)}
                  />
                </div>

                <div {...buildModalFieldTargetDomProps('promptMediaUrl', activeHighlightKey)}>
                  <QuestionMediaField
                    interviewId={interviewId}
                    locale={locale}
                    questionId={q.id}
                    questionPrompt={q.prompt}
                    value={q.promptMedia}
                    error={mediaError}
                    postMediaAudioError={getError?.(`questions.${idx}.promptMedia.postMediaAudioUrl`)}
                    onChange={(nextMedia) => onPatch({ promptMedia: nextMedia })}
                    onBlur={() => onTouchField?.(`questions.${idx}.promptMedia.url`)}
                    onPostMediaAudioBlur={() =>
                      onTouchField?.(`questions.${idx}.promptMedia.postMediaAudioUrl`)
                    }
                  />
                </div>
              </GroupedListItem>
            </GroupedList>
          </GroupedSection>

          <GroupedSection title="Alur Pertanyaan">
            <GroupedList>
              <GroupedListItem>
                {q.type === 'open' ? (
                  <Field
                    data-invalid={Boolean(nextError)}
                    {...buildModalFieldTargetDomProps('next', activeHighlightKey, 'w-full')}
                  >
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
                    highlightedFieldKey={activeHighlightKey}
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
                itemProps={buildModalFieldTargetDomProps('disabled', activeHighlightKey)}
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
                <Field
                  data-invalid={Boolean(helperError)}
                  {...buildModalFieldTargetDomProps('helper', activeHighlightKey)}
                >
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
                  <label
                    {...buildModalFieldTargetDomProps(
                      'optional',
                      activeHighlightKey,
                      'flex cursor-pointer items-center gap-2 px-1 py-1 text-sm text-foreground',
                    )}
                  >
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
                  itemProps={buildModalFieldTargetDomProps('skepticismEnabled', activeHighlightKey)}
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
                  <Field
                    data-invalid={Boolean(maxSecondsError)}
                    {...buildModalFieldTargetDomProps('maxAnswerSeconds', activeHighlightKey)}
                  >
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
