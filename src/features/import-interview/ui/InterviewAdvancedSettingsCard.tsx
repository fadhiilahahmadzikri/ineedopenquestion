'use client';

import { useState } from 'react';
import { SlidersHorizontalIcon } from 'lucide-react';
import { INTERVIEW_FIELD_LIMITS } from '@/entities/interview';
import { formatNumberInput, parseNumberInput } from '@/shared/model';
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
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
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
 * Compact settings trigger that opens a modal dialog for opening consent,
 * recording limits, data retention, and thank-you closing voice/SRT/actions.
 */
export function InterviewAdvancedSettingsCard({
  interviewId,
  draft,
  onUpdateDraft,
  getError,
  onTouchField,
}: InterviewAdvancedSettingsCardProps) {
  const [modalOpen, setModalOpen] = useState(false);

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

  const hasAdvancedErrors = Boolean(
    maxSecError ||
      retentionError ||
      consentVersionError ||
      consentTitleError ||
      consentBodyError ||
      endTitleError ||
      endMessageError ||
      endAudioError ||
      endActionLabelError ||
      endActionUrlError,
  );

  return (
    <GroupedSection title="Pengaturan Lanjutan">
      <GroupedList>
        <GroupedListItem
          interactive
          className={
            hasAdvancedErrors
              ? 'flex flex-wrap items-center justify-between gap-3 ring-1 ring-inset ring-destructive/40'
              : 'flex flex-wrap items-center justify-between gap-3'
          }
        >
          <div className="flex min-w-0 items-center gap-3">
            <SkeuomorphicShelter size="sm" tone={hasAdvancedErrors ? 'danger' : 'neutral'}>
              <SlidersHorizontalIcon className="size-4" aria-hidden="true" />
            </SkeuomorphicShelter>
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-medium text-foreground">
                Layar Pembuka, Penutup &amp; Batas Sistem
              </p>
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge variant="squircleNeutral">{draft.defaultMaxAnswerSeconds} dtk rekam</Badge>
                <Badge variant="squircleNeutral">Retensi {draft.retentionDays} hr</Badge>
                {draft.endAudioUrl.trim() ? (
                  <Badge variant="squircleAmber">Suara penutup aktif</Badge>
                ) : null}
                {hasAdvancedErrors ? (
                  <Badge variant="squircleDestructive">Perlu perbaikan</Badge>
                ) : null}
              </div>
            </div>
          </div>

          <Button type="button" variant="outline" size="sm" onClick={() => setModalOpen(true)}>
            Ubah Pengaturan
          </Button>
        </GroupedListItem>
      </GroupedList>

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-h-[88dvh] max-w-2xl overflow-y-auto p-6">
          <DialogHeader>
            <DialogTitle>Layar Pembuka, Penutup &amp; Batas Rekam</DialogTitle>
            <DialogDescription>
              Atur persetujuan awal, batas waktu jawaban, serta ucapan, suara maskot, dan tombol pada
              halaman terima kasih.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-5 py-1">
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
          </div>

          <DialogFooter>
            <Button type="button" onClick={() => setModalOpen(false)}>
              Selesai
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </GroupedSection>
  );
}
