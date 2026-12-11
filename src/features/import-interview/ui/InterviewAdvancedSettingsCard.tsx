'use client';

import { useRef, useState } from 'react';
import { ArrowUpRightIcon } from 'lucide-react';
import {
  INTERVIEW_FIELD_LIMITS,
  SELFIE_ASPECT_PRESETS,
  computeSelfieAspectMetrics,
  type SelfieMode,
  type SkepticismMode,
} from '@/entities/interview';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field';
import {
  GROUPED_ITEM_PADDING_CLASS,
  GroupedList,
  GroupedListItem,
  GroupedSection,
} from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import { ScrubField } from '@/shared/ui/scrub-field';
import { Textarea } from '@/shared/ui/textarea';
import { TopperSelectRow, type TopperSelectOption } from '@/shared/ui/topper-select';
import { SettingToggleRow, TopperAdjustRow } from '@/shared/ui/topper-setting-rows';
import { cn } from '@/shared/lib/utils';
import type { InterviewBuilderDraft } from '../model/builder';
import { QuestionAudioField } from './QuestionAudioField';
import { SelfieFrameRatioDialog } from './SelfieFrameRatioDialog';

const SKEPTICISM_OPTIONS: readonly TopperSelectOption<SkepticismMode>[] = [
  {
    value: 'off',
    label: 'Nonaktif',
    description: 'Langsung merekam jawaban tanpa menanyakan pertanyaan sebelumnya.',
  },
  {
    value: 'global',
    label: 'Semua pertanyaan',
    description: 'Tampilkan konfirmasi jawaban sebelumnya di setiap pertanyaan suara.',
  },
  {
    value: 'per_question',
    label: 'Atur per pertanyaan',
    description: 'Aktifkan manual per item melalui Pengaturan Tambahan pertanyaan.',
  },
];

const SELFIE_MODE_OPTIONS: readonly TopperSelectOption<SelfieMode>[] = [
  {
    value: 'disabled',
    label: 'Nonaktif',
    description: 'Wawancara selesai tanpa langkah pengambilan foto selfie.',
  },
  {
    value: 'optional',
    label: 'Opsional',
    description: 'Responden dapat mengambil foto selfie atau melewati langkah ini.',
  },
  {
    value: 'required',
    label: 'Wajib',
    description: 'Responden harus mengambil foto selfie sebelum mengirim jawaban.',
  },
];

interface InterviewAdvancedSettingsCardProps {
  interviewId?: string;
  draft: InterviewBuilderDraft;
  onUpdateDraft: (patch: Partial<InterviewBuilderDraft>) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

/**
 * Renders advanced interview settings grouped by interaction archetype and respondent flow:
 * 1) Answer flow (toggles + Topper selection)
 * 2) Recording bounds & retention (Topper numeric adjustment rows)
 * 3) Selfie documentation (Topper selection + frame ratio studio modal)
 * 4) Consent copy & closing screen / audio.
 */
export function InterviewAdvancedSettingsCard({
  interviewId,
  draft,
  onUpdateDraft,
  getError,
  onTouchField,
}: InterviewAdvancedSettingsCardProps) {
  const [ratioModalOpen, setRatioModalOpen] = useState(false);

  const [stagedMaxSeconds, setStagedMaxSeconds] = useState(draft.defaultMaxAnswerSeconds);
  const stagedMaxSecondsRef = useRef(stagedMaxSeconds);

  const [stagedRetentionDays, setStagedRetentionDays] = useState(draft.retentionDays);
  const stagedRetentionDaysRef = useRef(stagedRetentionDays);

  const maxSecError = getError?.('defaultMaxAnswerSeconds');
  const retentionError = getError?.('retentionDays');
  const consentTitleError = getError?.('consentTitle');
  const consentBodyError = getError?.('consentBody');
  const endTitleError = getError?.('endTitle');
  const endMessageError = getError?.('endMessage');
  const endAudioError = getError?.('endAudioUrl');
  const endActionLabelError = getError?.('endActionLabel');
  const endActionUrlError = getError?.('endActionUrl');

  const ratioMetrics = computeSelfieAspectMetrics(
    draft.selfieAspectRatio,
    draft.selfieCustomWidth,
    draft.selfieCustomHeight,
  );
  const matchedPreset = SELFIE_ASPECT_PRESETS.find((p) => p.value === draft.selfieAspectRatio);
  const ratioSummary =
    draft.selfieAspectRatio === 'custom'
      ? `Kustom (${ratioMetrics.label})`
      : (matchedPreset?.label ?? ratioMetrics.label);

  return (
    <div className="flex flex-col gap-6">
      <GroupedSection
        title="Alur Jawaban"
        description="Kontrol verifikasi jawaban, halaman ulasan, dan cek jawaban sebelumnya."
      >
        <GroupedList>
          <SettingToggleRow
            title="Konfirmasi tiap jawaban sebelum lanjut"
            description="Tampilkan ringkasan transkrip untuk diverifikasi narasumber per pertanyaan."
            checked={draft.perAnswerConfirm}
            ariaLabel="Konfirmasi tiap jawaban sebelum lanjut"
            onCheckedChange={(checked) => onUpdateDraft({ perAnswerConfirm: checked })}
          />

          <SettingToggleRow
            title="Tampilkan halaman ulasan akhir"
            description="Narasumber dapat meninjau ulang seluruh jawaban sebelum pengiriman final."
            checked={draft.finalReview}
            ariaLabel="Tampilkan halaman ulasan akhir"
            onCheckedChange={(checked) => onUpdateDraft({ finalReview: checked })}
          />

          <TopperSelectRow
            title="Cek jawaban sebelumnya"
            description={
              draft.skepticismMode === 'per_question'
                ? 'Aktifkan per item melalui Pengaturan Tambahan di Daftar Pertanyaan.'
                : 'Setelah audio pertanyaan selesai, tanyakan apakah hal ini sudah dijawab sebelumnya.'
            }
            drawerTitle="Cek Jawaban Sebelumnya"
            drawerDescription="Pilih kapan konfirmasi jawaban sebelumnya ditampilkan kepada narasumber."
            value={draft.skepticismMode}
            options={SKEPTICISM_OPTIONS}
            onValueChange={(nextMode) => onUpdateDraft({ skepticismMode: nextMode })}
          />
        </GroupedList>
      </GroupedSection>

      <GroupedSection
        title="Batas Waktu & Penyimpanan"
        description="Durasi maksimal perekaman bawaan dan lama penyimpanan jawaban."
      >
        <GroupedList>
          <TopperAdjustRow
            title="Batas waktu rekam"
            description="Durasi maksimal perekaman audio bawaan per pertanyaan."
            valueLabel={`${draft.defaultMaxAnswerSeconds} detik`}
            drawerTitle="Batas Waktu Rekam"
            drawerDescription="Atur batas durasi bawaan untuk setiap rekaman jawaban suara."
            error={maxSecError}
            onPrepareOpen={() => {
              stagedMaxSecondsRef.current = draft.defaultMaxAnswerSeconds;
              setStagedMaxSeconds(draft.defaultMaxAnswerSeconds);
            }}
            onSave={() => {
              const clamped = Math.max(
                INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN,
                Math.min(
                  INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX,
                  Math.round(stagedMaxSecondsRef.current),
                ),
              );
              onUpdateDraft({ defaultMaxAnswerSeconds: clamped });
              onTouchField?.('defaultMaxAnswerSeconds');
              return true;
            }}
          >
            <Field data-invalid={Boolean(maxSecError)}>
              <ScrubField
                id="iv-max-sec"
                label="Batas rekam"
                suffix="dtk"
                value={stagedMaxSeconds}
                defaultValue={INTERVIEW_FIELD_LIMITS.DEFAULT_MAX_ANSWER_SECONDS}
                min={INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN}
                max={INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX}
                step={1}
                coarseMultiplier={10}
                fineMultiplier={1}
                sensitivity={3}
                invalid={Boolean(maxSecError)}
                onChange={(next) => {
                  stagedMaxSecondsRef.current = next;
                  setStagedMaxSeconds(next);
                }}
                className="w-full"
              />
              <FieldDescription>
                Rentang {INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MIN} sampai{' '}
                {INTERVIEW_FIELD_LIMITS.MAX_ANSWER_SECONDS_MAX} detik.
              </FieldDescription>
              <FieldError errors={maxSecError ? [{ message: maxSecError }] : undefined} />
            </Field>
          </TopperAdjustRow>

          <TopperAdjustRow
            title="Masa simpan data"
            description="Lama penyimpanan rekaman suara dan transkrip jawaban di server."
            valueLabel={`${draft.retentionDays} hari`}
            drawerTitle="Masa Simpan Data"
            drawerDescription="Tentukan jumlah hari penyimpanan data wawancara narasumber."
            error={retentionError}
            onPrepareOpen={() => {
              stagedRetentionDaysRef.current = draft.retentionDays;
              setStagedRetentionDays(draft.retentionDays);
            }}
            onSave={() => {
              const clamped = Math.max(
                INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MIN,
                Math.min(
                  INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MAX,
                  Math.round(stagedRetentionDaysRef.current),
                ),
              );
              onUpdateDraft({ retentionDays: clamped });
              onTouchField?.('retentionDays');
              return true;
            }}
          >
            <Field data-invalid={Boolean(retentionError)}>
              <ScrubField
                id="iv-retention"
                label="Simpan data"
                suffix="hr"
                value={stagedRetentionDays}
                defaultValue={INTERVIEW_FIELD_LIMITS.DEFAULT_RETENTION_DAYS}
                min={INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MIN}
                max={INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MAX}
                step={1}
                coarseMultiplier={10}
                fineMultiplier={1}
                sensitivity={2}
                invalid={Boolean(retentionError)}
                onChange={(next) => {
                  stagedRetentionDaysRef.current = next;
                  setStagedRetentionDays(next);
                }}
                className="w-full"
              />
              <FieldDescription>
                Rentang {INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MIN} sampai{' '}
                {INTERVIEW_FIELD_LIMITS.RETENTION_DAYS_MAX} hari.
              </FieldDescription>
              <FieldError errors={retentionError ? [{ message: retentionError }] : undefined} />
            </Field>
          </TopperAdjustRow>
        </GroupedList>
      </GroupedSection>

      <GroupedSection
        title="Dokumentasi Foto Selfie"
        description="Kewajiban pengambilan foto selfie responden dan proporsi bingkai kamera."
      >
        <GroupedList>
          <TopperSelectRow
            title="Kebutuhan Selfie"
            description="Atur pengambilan foto selfie narasumber sebelum pengiriman akhir."
            drawerTitle="Kebutuhan Selfie"
            drawerDescription="Pilih kewajiban foto selfie saat responden menyelesaikan wawancara."
            value={draft.selfieMode}
            options={SELFIE_MODE_OPTIONS}
            onValueChange={(nextMode) => onUpdateDraft({ selfieMode: nextMode })}
          />

          {draft.selfieMode !== 'disabled' ? (
            <GroupedListItem flush interactive>
              <button
                type="button"
                aria-label="Atur rasio bingkai kamera"
                onClick={() => setRatioModalOpen(true)}
                className={cn(
                  'flex min-h-[4.25rem] w-full cursor-pointer items-center justify-between gap-4 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                  GROUPED_ITEM_PADDING_CLASS,
                )}
              >
                <span className="min-w-0 flex-1 space-y-0.5">
                  <span className="block text-sm font-medium text-foreground">
                    Rasio Bingkai Kamera
                  </span>
                  <span className="block text-xs leading-relaxed text-muted-foreground">
                    Pratinjau langsung kamera dan proporsi potongan bingkai.
                  </span>
                </span>
                <span className="inline-flex max-w-[45%] shrink-0 items-center gap-1.5 text-right">
                  <span className="truncate text-xs font-medium text-foreground sm:text-sm">
                    {ratioSummary}
                  </span>
                  <ArrowUpRightIcon
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden="true"
                  />
                </span>
              </button>
            </GroupedListItem>
          ) : null}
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
                placeholder="Contoh: Persetujuan Perekaman Wawancara"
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
                placeholder="Contoh: Rekaman suara digunakan untuk evaluasi layanan."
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
        title="Halaman Terima Kasih & Suara Penutup"
        description="Tampilan penutup, tombol aksi opsional, dan audio yang dibacakan maskot saat selesai."
      >
        <GroupedList>
          <GroupedListItem className="space-y-4">
            <Field data-invalid={Boolean(endTitleError)}>
              <FieldLabel htmlFor="iv-end-title">Header Halaman Terima Kasih</FieldLabel>
              <Input
                id="iv-end-title"
                placeholder="Contoh: Terima kasih atas partisipasi Anda"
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
                placeholder="Contoh: Jawaban Anda telah kami terima dengan baik."
                value={draft.endMessage}
                aria-invalid={Boolean(endMessageError) || undefined}
                onChange={(e) => onUpdateDraft({ endMessage: e.target.value })}
                onBlur={() => onTouchField?.('endMessage')}
              />
              <FieldError errors={endMessageError ? [{ message: endMessageError }] : undefined} />
            </Field>
          </GroupedListItem>

          <GroupedListItem>
            <div className="grid gap-4 sm:grid-cols-2">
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
                  placeholder="Contoh: https://contoh.id/selesai"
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
          </GroupedListItem>

          <GroupedListItem>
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
        </GroupedList>
      </GroupedSection>

      <SelfieFrameRatioDialog
        open={ratioModalOpen}
        onOpenChange={setRatioModalOpen}
        aspectRatio={draft.selfieAspectRatio}
        customWidth={draft.selfieCustomWidth}
        customHeight={draft.selfieCustomHeight}
        onChange={onUpdateDraft}
      />
    </div>
  );
}
