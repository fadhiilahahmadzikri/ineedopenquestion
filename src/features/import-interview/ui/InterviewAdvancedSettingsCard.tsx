'use client';

import { CameraIcon } from 'lucide-react';
import {
  INTERVIEW_FIELD_LIMITS,
  type SelfieAspectRatio,
  type SelfieMode,
} from '@/entities/interview';
import { formatNumberInput, parseNumberInput } from '@/shared/model';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field, FieldError, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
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
 * Renders opening consent, limits, retention policy, and closing thank-you voice/CTA settings
 * directly inside the dedicated Pengaturan Lanjutan section tab.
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
  const consentVersionError = getError?.('consentVersion');
  const consentTitleError = getError?.('consentTitle');
  const consentBodyError = getError?.('consentBody');
  const endTitleError = getError?.('endTitle');
  const endMessageError = getError?.('endMessage');
  const endAudioError = getError?.('endAudioUrl');
  const endActionLabelError = getError?.('endActionLabel');
  const endActionUrlError = getError?.('endActionUrl');

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Layar Pembuka, Penutup &amp; Batas Sistem</CardTitle>
        <CardDescription>
          Atur persetujuan awal, batas waktu jawaban, retensi data, serta suara maskot dan tombol
          aksi di halaman terima kasih.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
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
            <FieldError errors={retentionError ? [{ message: retentionError }] : undefined} />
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
        </div>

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

        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(endActionLabelError)}>
            <FieldLabel htmlFor="iv-end-action-label">Label Tombol Aksi Penutup (opsional)</FieldLabel>
            <Input
              id="iv-end-action-label"
              placeholder="Contoh: Kembali ke Beranda"
              value={draft.endActionLabel}
              aria-invalid={Boolean(endActionLabelError) || undefined}
              onChange={(e) => onUpdateDraft({ endActionLabel: e.target.value })}
              onBlur={() => onTouchField?.('endActionLabel')}
            />
            <FieldError
              errors={endActionLabelError ? [{ message: endActionLabelError }] : undefined}
            />
          </Field>
          <Field data-invalid={Boolean(endActionUrlError)}>
            <FieldLabel htmlFor="iv-end-action-url">URL Tombol Aksi Penutup (opsional)</FieldLabel>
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
        </div>

        <div className="flex flex-wrap gap-6 border-t border-border/60 pt-3 text-sm">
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

        <div className="space-y-3 border-t border-border/60 pt-4">
          <div className="flex items-center gap-2">
            <CameraIcon className="size-4 text-muted-foreground" aria-hidden="true" />
            <div>
              <p className="text-sm font-medium text-foreground">Dokumentasi Foto Selfie</p>
              <p className="text-xs text-muted-foreground">
                Diambil di akhir wawancara setelah narasumber meninjau jawaban, sebelum pengiriman
                akhir.
              </p>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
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
          </div>

          {draft.selfieMode !== 'disabled' && draft.selfieAspectRatio === 'custom' ? (
            <div className="grid max-w-sm grid-cols-2 gap-3 rounded-xl border border-border/60 bg-muted/20 p-3">
              <Field>
                <FieldLabel htmlFor="builder-selfie-width">Rasio Lebar</FieldLabel>
                <Input
                  id="builder-selfie-width"
                  type="number"
                  min={1}
                  max={100}
                  value={formatNumberInput(draft.selfieCustomWidth)}
                  onChange={(e) => {
                    const parsed = parseNumberInput(e.target.value);
                    onUpdateDraft({
                      selfieCustomWidth: parsed !== undefined ? Math.max(1, Math.min(100, parsed)) : 1,
                    });
                  }}
                />
              </Field>
              <Field>
                <FieldLabel htmlFor="builder-selfie-height">Rasio Tinggi</FieldLabel>
                <Input
                  id="builder-selfie-height"
                  type="number"
                  min={1}
                  max={100}
                  value={formatNumberInput(draft.selfieCustomHeight)}
                  onChange={(e) => {
                    const parsed = parseNumberInput(e.target.value);
                    onUpdateDraft({
                      selfieCustomHeight: parsed !== undefined ? Math.max(1, Math.min(100, parsed)) : 1,
                    });
                  }}
                />
              </Field>
            </div>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}
