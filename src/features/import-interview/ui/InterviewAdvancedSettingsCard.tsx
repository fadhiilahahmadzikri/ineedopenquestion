'use client';

import {
  INTERVIEW_FIELD_LIMITS,
  type SelfieAspectRatio,
  type SelfieMode,
} from '@/entities/interview';
import { Button } from '@/shared/ui/button';
import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import { ScrubField } from '@/shared/ui/scrub-field';
import { Switch } from '@/shared/ui/switch';
import { Textarea } from '@/shared/ui/textarea';
import type { InterviewBuilderDraft } from '../model/builder';
import { QuestionAudioField } from './QuestionAudioField';

interface InterviewAdvancedSettingsCardProps {
  interviewId?: string;
  draft: InterviewBuilderDraft;
  onUpdateDraft: (patch: Partial<InterviewBuilderDraft>) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

/**
 * Renders advanced interview settings broken into calm, vertically stacked
 * Clerk-style setting sections (bounds, opening consent, flow/selfie, closing).
 */
export function InterviewAdvancedSettingsCard({
  interviewId,
  draft,
  onUpdateDraft,
  getError,
  onTouchField,
}: InterviewAdvancedSettingsCardProps) {
  const maxSecError = getError?.('defaultMaxAnswerSeconds');
  const retentionError = getError?.('retentionDays');
  const consentTitleError = getError?.('consentTitle');
  const consentBodyError = getError?.('consentBody');
  const endTitleError = getError?.('endTitle');
  const endMessageError = getError?.('endMessage');
  const endAudioError = getError?.('endAudioUrl');
  const endActionLabelError = getError?.('endActionLabel');
  const endActionUrlError = getError?.('endActionUrl');

  return (
    <div className="flex flex-col gap-6">
      <GroupedSection
        title="Batas Waktu &amp; Retensi"
        description="Durasi maksimal perekaman bawaan dan masa simpan data jawaban."
      >
        <GroupedList>
          <GroupedListItem>
            <div className="flex flex-wrap items-start gap-3">
              <Field
                data-invalid={Boolean(maxSecError)}
                className="w-auto min-w-[196px] flex-1 sm:flex-initial"
              >
                <ScrubField
                  id="iv-max-sec"
                  label="Batas rekam"
                  suffix="dtk"
                  value={draft.defaultMaxAnswerSeconds}
                  defaultValue={INTERVIEW_FIELD_LIMITS.DEFAULT_MAX_ANSWER_SECONDS}
                  min={INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN}
                  max={INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX}
                  step={1}
                  coarseMultiplier={10}
                  fineMultiplier={1}
                  sensitivity={3}
                  invalid={Boolean(maxSecError)}
                  onChange={(next) => onUpdateDraft({ defaultMaxAnswerSeconds: next })}
                  onBlur={() => onTouchField?.('defaultMaxAnswerSeconds')}
                  className="w-full sm:w-52"
                />
                <FieldError errors={maxSecError ? [{ message: maxSecError }] : undefined} />
              </Field>

              <Field
                data-invalid={Boolean(retentionError)}
                className="w-auto min-w-[196px] flex-1 sm:flex-initial"
              >
                <ScrubField
                  id="iv-retention"
                  label="Simpan data"
                  suffix="hr"
                  value={draft.retentionDays}
                  defaultValue={INTERVIEW_FIELD_LIMITS.DEFAULT_RETENTION_DAYS}
                  min={INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MIN}
                  max={INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MAX}
                  step={1}
                  coarseMultiplier={10}
                  fineMultiplier={1}
                  sensitivity={2}
                  invalid={Boolean(retentionError)}
                  onChange={(next) => onUpdateDraft({ retentionDays: next })}
                  onBlur={() => onTouchField?.('retentionDays')}
                  className="w-full sm:w-52"
                />
                <FieldError errors={retentionError ? [{ message: retentionError }] : undefined} />
              </Field>
            </div>
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>

      <GroupedSection
        title="Layar Persetujuan Awal"
        description="Informasi izin perekaman yang dibaca responden sebelum wawancara dimulai."
      >
        <GroupedList>
          <GroupedListItem className="space-y-4">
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
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>

      <GroupedSection
        title="Alur Jawaban &amp; Dokumentasi Foto Selfie"
        description="Kontrol konfirmasi tiap pertanyaan, halaman ulasan, dan pengambilan foto selfie."
      >
        <GroupedList>
          <GroupedListItem interactive className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">
                Konfirmasi tiap jawaban sebelum lanjut
              </p>
              <p className="text-xs text-muted-foreground">
                Menampilkan ringkasan transkrip untuk diverifikasi narasumber per pertanyaan.
              </p>
            </div>
            <Switch
              checked={draft.perAnswerConfirm}
              aria-label="Konfirmasi tiap jawaban sebelum lanjut"
              onCheckedChange={(checked) => onUpdateDraft({ perAnswerConfirm: checked })}
            />
          </GroupedListItem>

          <GroupedListItem interactive className="flex items-center justify-between gap-4">
            <div className="space-y-0.5">
              <p className="text-sm font-medium text-foreground">Tampilkan halaman ulasan akhir</p>
              <p className="text-xs text-muted-foreground">
                Memungkinkan narasumber meninjau ulang seluruh jawaban sebelum pengiriman final.
              </p>
            </div>
            <Switch
              checked={draft.finalReview}
              aria-label="Tampilkan halaman ulasan akhir"
              onCheckedChange={(checked) => onUpdateDraft({ finalReview: checked })}
            />
          </GroupedListItem>

          <GroupedListItem className="space-y-4">
            <Field>
              <FieldLabel>Kebutuhan Selfie</FieldLabel>
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Kebutuhan Selfie">
                {(
                  [
                    { value: 'disabled', label: 'Nonaktif' },
                    { value: 'optional', label: 'Opsional' },
                    { value: 'required', label: 'Wajib' },
                  ] as ReadonlyArray<{ value: SelfieMode; label: string }>
                ).map((option) => (
                  <Button
                    key={option.value}
                    type="button"
                    size="sm"
                    variant={draft.selfieMode === option.value ? 'default' : 'outline'}
                    role="radio"
                    aria-checked={draft.selfieMode === option.value}
                    onClick={() => onUpdateDraft({ selfieMode: option.value })}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
            </Field>

            {draft.selfieMode !== 'disabled' ? (
              <Field>
                <FieldLabel>Rasio Bingkai Kamera</FieldLabel>
                <div
                  className="flex flex-wrap gap-2"
                  role="radiogroup"
                  aria-label="Rasio Bingkai Kamera"
                >
                  {(
                    [
                      { value: '1:1', label: '1:1 Persegi' },
                      { value: '4:3', label: '4:3 Lanskap' },
                      { value: '16:9', label: '16:9 Lebar' },
                      { value: 'custom', label: 'Kustom' },
                    ] as ReadonlyArray<{ value: SelfieAspectRatio; label: string }>
                  ).map((ratio) => (
                    <Button
                      key={ratio.value}
                      type="button"
                      size="sm"
                      variant={draft.selfieAspectRatio === ratio.value ? 'default' : 'outline'}
                      role="radio"
                      aria-checked={draft.selfieAspectRatio === ratio.value}
                      onClick={() => onUpdateDraft({ selfieAspectRatio: ratio.value })}
                    >
                      {ratio.label}
                    </Button>
                  ))}
                </div>
              </Field>
            ) : null}

            {draft.selfieMode !== 'disabled' && draft.selfieAspectRatio === 'custom' ? (
              <div className="grid max-w-sm grid-cols-2 gap-3 rounded-xl border border-border/60 bg-surface-tray p-3">
                <ScrubField
                  id="builder-selfie-width"
                  label="Lebar"
                  value={draft.selfieCustomWidth}
                  defaultValue={4}
                  min={1}
                  max={100}
                  step={1}
                  coarseMultiplier={5}
                  fineMultiplier={1}
                  sensitivity={3}
                  onChange={(next) => onUpdateDraft({ selfieCustomWidth: next })}
                  className="w-full"
                />
                <ScrubField
                  id="builder-selfie-height"
                  label="Tinggi"
                  value={draft.selfieCustomHeight}
                  defaultValue={3}
                  min={1}
                  max={100}
                  step={1}
                  coarseMultiplier={5}
                  fineMultiplier={1}
                  sensitivity={3}
                  onChange={(next) => onUpdateDraft({ selfieCustomHeight: next })}
                  className="w-full"
                />
              </div>
            ) : null}
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>

      <GroupedSection
        title="Halaman Terima Kasih &amp; Suara Penutup"
        description="Tampilan penutup setelah wawancara selesai dikirim beserta tombol aksi opsional."
      >
        <GroupedList>
          <GroupedListItem className="space-y-4">
            <Field data-invalid={Boolean(endTitleError)}>
              <FieldLabel htmlFor="iv-end-title">Header Halaman Terima Kasih</FieldLabel>
              <Input
                id="iv-end-title"
                value={draft.endTitle}
                aria-invalid={Boolean(endTitleError) || undefined}
                onChange={(e) => onUpdateDraft({ endTitle: e.target.value })}
                onBlur={() => onTouchField?.('endTitle')}
              />
              <FieldError errors={endTitleError ? [{ message: endTitleError }] : undefined} />
            </Field>

            <Field data-invalid={Boolean(endMessageError)}>
              <FieldLabel htmlFor="iv-end-msg">Subtitle / Transkrip Penutup</FieldLabel>
              <Textarea
                id="iv-end-msg"
                rows={3}
                value={draft.endMessage}
                aria-invalid={Boolean(endMessageError) || undefined}
                onChange={(e) => onUpdateDraft({ endMessage: e.target.value })}
                onBlur={() => onTouchField?.('endMessage')}
              />
              <FieldError errors={endMessageError ? [{ message: endMessageError }] : undefined} />
            </Field>

            <QuestionAudioField
              interviewId={interviewId}
              locale={draft.locale}
              questionId={draft.endId}
              questionPrompt={draft.endMessage}
              value={draft.endAudioUrl}
              srtValue={draft.endAudioSrt ?? ''}
              cacheKeyValue={draft.endAudioCacheKey ?? ''}
              label="Suara Maskot Penutup (opsional, Google Drive / URL HTTPS)"
              error={endAudioError}
              onChange={(nextUrl) =>
                onUpdateDraft({
                  endAudioUrl: nextUrl,
                  ...(nextUrl.trim() !== draft.endAudioUrl.trim()
                    ? { endAudioSrt: '', endAudioCacheKey: '' }
                    : {}),
                })
              }
              onSrtGenerated={(next) =>
                onUpdateDraft({
                  endAudioSrt: next.srt,
                  ...(next.cacheKey ? { endAudioCacheKey: next.cacheKey } : {}),
                })
              }
              onSrtChange={(nextSrt) => onUpdateDraft({ endAudioSrt: nextSrt })}
              onBlur={() => onTouchField?.('endAudioUrl')}
            />
          </GroupedListItem>

          <GroupedListItem className="space-y-4">
            <Field data-invalid={Boolean(endActionLabelError)}>
              <FieldLabel htmlFor="iv-end-action-label">
                Label Tombol Aksi Penutup (opsional)
              </FieldLabel>
              <Input
                id="iv-end-action-label"
                placeholder="Contoh: Kembali ke Beranda"
                value={draft.endActionLabel}
                aria-invalid={Boolean(endActionLabelError) || undefined}
                onChange={(e) => onUpdateDraft({ endActionLabel: e.target.value })}
                onBlur={() => onTouchField?.('endActionLabel')}
                className="sm:max-w-md"
              />
              <FieldError
                errors={endActionLabelError ? [{ message: endActionLabelError }] : undefined}
              />
            </Field>

            <Field data-invalid={Boolean(endActionUrlError)}>
              <FieldLabel htmlFor="iv-end-action-url">
                URL Tombol Aksi Penutup (opsional)
              </FieldLabel>
              <Input
                id="iv-end-action-url"
                type="url"
                placeholder="https://contoh.id/selesai"
                value={draft.endActionUrl}
                aria-invalid={Boolean(endActionUrlError) || undefined}
                onChange={(e) => onUpdateDraft({ endActionUrl: e.target.value })}
                onBlur={() => onTouchField?.('endActionUrl')}
              />
              <FieldError
                errors={endActionUrlError ? [{ message: endActionUrlError }] : undefined}
              />
            </Field>
          </GroupedListItem>
        </GroupedList>
      </GroupedSection>
    </div>
  );
}
