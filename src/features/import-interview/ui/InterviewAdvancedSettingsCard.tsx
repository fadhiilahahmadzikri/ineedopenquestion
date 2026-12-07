'use client';

import { useState } from 'react';
import { INTERVIEW_FIELD_LIMITS } from '@/entities/interview';
import { formatNumberInput, parseNumberInput } from '@/shared/model';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shared/ui/accordion';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import type { InterviewBuilderDraft } from '../model/builder';

interface InterviewAdvancedSettingsCardProps {
  draft: InterviewBuilderDraft;
  onUpdateDraft: (patch: Partial<InterviewBuilderDraft>) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

/** Flat grouped settings for intro consent, closing screen, recording limits, and data retention. */
export function InterviewAdvancedSettingsCard({
  draft,
  onUpdateDraft,
  getError,
  onTouchField,
}: InterviewAdvancedSettingsCardProps) {
  const [userExpanded, setUserExpanded] = useState(false);
  const maxSecError = getError?.('defaultMaxAnswerSeconds');
  const retentionError = getError?.('retentionDays');
  const consentVersionError = getError?.('consentVersion');
  const consentTitleError = getError?.('consentTitle');
  const consentBodyError = getError?.('consentBody');
  const endTitleError = getError?.('endTitle');
  const endMessageError = getError?.('endMessage');
  const hasAdvancedErrors = Boolean(
    maxSecError ||
      retentionError ||
      consentVersionError ||
      consentTitleError ||
      consentBodyError ||
      endTitleError ||
      endMessageError,
  );
  const accordionValue = userExpanded || hasAdvancedErrors ? ['advanced-settings'] : [];

  return (
    <GroupedSection title="Pengaturan Lanjutan">
      <GroupedList>
        <GroupedListItem className="py-1.5 sm:py-2">
          <Accordion
            value={accordionValue}
            onValueChange={(vals) => setUserExpanded(vals.includes('advanced-settings'))}
          >
            <AccordionItem value="advanced-settings" className="border-b-0">
              <AccordionTrigger className="py-2 text-sm font-medium">
                <span>
                  Layar Pembuka, Penutup, Batas Rekam &amp; Retensi Data
                  {hasAdvancedErrors ? (
                    <span className="ml-2 text-xs font-normal text-destructive">
                      Perlu perbaikan
                    </span>
                  ) : null}
                </span>
              </AccordionTrigger>
              <AccordionContent className="flex flex-col gap-5 pt-3 pb-2">
                <div className="grid gap-4 sm:grid-cols-3">
                  <Field data-invalid={Boolean(maxSecError)}>
                    <FieldLabel htmlFor="iv-max-sec">Batas Rekam Default (dtk)</FieldLabel>
                    <Input
                      id="iv-max-sec"
                      type="number"
                      min={INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN}
                      max={INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX}
                      aria-invalid={Boolean(maxSecError) || undefined}
                      value={formatNumberInput(draft.defaultMaxAnswerSeconds)}
                      onChange={(e) =>
                        onUpdateDraft({
                          defaultMaxAnswerSeconds: parseNumberInput(e.target.value),
                        })
                      }
                      onBlur={() => onTouchField?.('defaultMaxAnswerSeconds')}
                    />
                    <FieldError errors={maxSecError ? [{ message: maxSecError }] : undefined} />
                  </Field>
                  <Field data-invalid={Boolean(retentionError)}>
                    <FieldLabel htmlFor="iv-retention">Simpan Data (hari)</FieldLabel>
                    <Input
                      id="iv-retention"
                      type="number"
                      min={INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MIN}
                      max={INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MAX}
                      aria-invalid={Boolean(retentionError) || undefined}
                      value={formatNumberInput(draft.retentionDays)}
                      onChange={(e) =>
                        onUpdateDraft({
                          retentionDays: parseNumberInput(e.target.value),
                        })
                      }
                      onBlur={() => onTouchField?.('retentionDays')}
                    />
                    <FieldError
                      errors={retentionError ? [{ message: retentionError }] : undefined}
                    />
                  </Field>
                  <Field data-invalid={Boolean(consentVersionError)}>
                    <FieldLabel htmlFor="iv-consent-ver">Versi Persetujuan</FieldLabel>
                    <Input
                      id="iv-consent-ver"
                      value={draft.consentVersion}
                      aria-invalid={Boolean(consentVersionError) || undefined}
                      onChange={(e) => onUpdateDraft({ consentVersion: e.target.value })}
                      onBlur={() => onTouchField?.('consentVersion')}
                    />
                    <FieldError
                      errors={consentVersionError ? [{ message: consentVersionError }] : undefined}
                    />
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field data-invalid={Boolean(consentTitleError)}>
                    <FieldLabel htmlFor="iv-consent-title">Judul Layar Pembuka</FieldLabel>
                    <Input
                      id="iv-consent-title"
                      value={draft.consentTitle}
                      aria-invalid={Boolean(consentTitleError) || undefined}
                      onChange={(e) => onUpdateDraft({ consentTitle: e.target.value })}
                      onBlur={() => onTouchField?.('consentTitle')}
                    />
                    <FieldError
                      errors={consentTitleError ? [{ message: consentTitleError }] : undefined}
                    />
                  </Field>
                  <Field data-invalid={Boolean(endTitleError)}>
                    <FieldLabel htmlFor="iv-end-title">Judul Layar Penutup</FieldLabel>
                    <Input
                      id="iv-end-title"
                      value={draft.endTitle}
                      aria-invalid={Boolean(endTitleError) || undefined}
                      onChange={(e) => onUpdateDraft({ endTitle: e.target.value })}
                      onBlur={() => onTouchField?.('endTitle')}
                    />
                    <FieldError
                      errors={endTitleError ? [{ message: endTitleError }] : undefined}
                    />
                  </Field>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Field data-invalid={Boolean(consentBodyError)}>
                    <FieldLabel htmlFor="iv-consent-body">Teks Persetujuan Perekaman</FieldLabel>
                    <Textarea
                      id="iv-consent-body"
                      rows={3}
                      value={draft.consentBody}
                      aria-invalid={Boolean(consentBodyError) || undefined}
                      onChange={(e) => onUpdateDraft({ consentBody: e.target.value })}
                      onBlur={() => onTouchField?.('consentBody')}
                    />
                    <FieldError
                      errors={consentBodyError ? [{ message: consentBodyError }] : undefined}
                    />
                  </Field>
                  <Field data-invalid={Boolean(endMessageError)}>
                    <FieldLabel htmlFor="iv-end-msg">Pesan Penutup</FieldLabel>
                    <Textarea
                      id="iv-end-msg"
                      rows={3}
                      value={draft.endMessage}
                      aria-invalid={Boolean(endMessageError) || undefined}
                      onChange={(e) => onUpdateDraft({ endMessage: e.target.value })}
                      onBlur={() => onTouchField?.('endMessage')}
                    />
                    <FieldError
                      errors={endMessageError ? [{ message: endMessageError }] : undefined}
                    />
                  </Field>
                </div>

                <div className="flex flex-wrap gap-6 pt-1 text-sm">
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <Checkbox
                      checked={draft.perAnswerConfirm}
                      onCheckedChange={(c) => onUpdateDraft({ perAnswerConfirm: c === true })}
                    />
                    <span>Konfirmasi tiap jawaban sebelum lanjut</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <Checkbox
                      checked={draft.finalReview}
                      onCheckedChange={(c) => onUpdateDraft({ finalReview: c === true })}
                    />
                    <span>Tampilkan halaman ulasan akhir</span>
                  </label>
                </div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
        </GroupedListItem>
      </GroupedList>
    </GroupedSection>
  );
}
