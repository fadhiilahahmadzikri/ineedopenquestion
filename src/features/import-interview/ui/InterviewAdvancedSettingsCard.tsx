'use client';

import { useRef, useState } from 'react';
import { ArrowUpRightIcon } from 'lucide-react';
import {
  INTERVIEW_FIELD_LIMITS,
  SELFIE_ASPECT_PRESETS,
  computeSelfieAspectMetrics,
  type OpenAnswerInputMode,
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
import { buildSearchTargetDomProps } from '../lib/builder-search-dom';
import { InterviewEndScreenSettingsSection } from './InterviewEndScreenSettingsSection';
import { InterviewOpeningSettingsSection } from './InterviewOpeningSettingsSection';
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

const OPEN_INPUT_MODE_OPTIONS: readonly TopperSelectOption<OpenAnswerInputMode>[] = [
  {
    value: 'voice_only',
    label: 'Suara saja (Bawaan)',
    description: 'Narasumber menjawab setiap pertanyaan terbuka menggunakan rekaman suara.',
  },
  {
    value: 'text_only',
    label: 'Teks saja (Ketik manual)',
    description: 'Dari awal hingga akhir, pertanyaan terbuka langsung dijawab lewat ketik teks.',
  },
  {
    value: 'per_question',
    label: 'Pilih per pertanyaan',
    description: 'Setiap pertanyaan menanyakan ke narasumber ingin menjawab lewat suara atau mengetik.',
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
  highlightedAnchorId?: string | null;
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
  highlightedAnchorId,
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
            itemProps={buildSearchTargetDomProps('builder-adv-confirm', highlightedAnchorId)}
            title="Konfirmasi tiap jawaban sebelum lanjut"
            description="Tampilkan ringkasan transkrip untuk diverifikasi narasumber per pertanyaan."
            checked={draft.perAnswerConfirm}
            ariaLabel="Konfirmasi tiap jawaban sebelum lanjut"
            onCheckedChange={(checked) => onUpdateDraft({ perAnswerConfirm: checked })}
          />

          <SettingToggleRow
            itemProps={buildSearchTargetDomProps('builder-adv-review', highlightedAnchorId)}
            title="Tampilkan halaman ulasan akhir"
            description="Narasumber dapat meninjau ulang seluruh jawaban sebelum pengiriman final."
            checked={draft.finalReview}
            ariaLabel="Tampilkan halaman ulasan akhir"
            onCheckedChange={(checked) => onUpdateDraft({ finalReview: checked })}
          />

          <SettingToggleRow
            itemProps={buildSearchTargetDomProps('builder-adv-intent-transition', highlightedAnchorId)}
            title="Animasi transisi intent"
            description="Aktifkan transisi visual bernuansa biru saat responden berpindah halaman atau pertanyaan."
            checked={draft.intentTransition}
            ariaLabel="Animasi transisi intent"
            onCheckedChange={(checked) => onUpdateDraft({ intentTransition: checked })}
          />

          <TopperSelectRow
            itemProps={buildSearchTargetDomProps('builder-adv-skepticism', highlightedAnchorId)}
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

          <TopperSelectRow
            itemProps={buildSearchTargetDomProps('builder-adv-open-input', highlightedAnchorId)}
            title="Metode input jawaban"
            description={
              draft.openInputMode === 'text_only'
                ? 'Seluruh pertanyaan terbuka memakai input ketik teks tanpa rekaman audio.'
                : draft.openInputMode === 'per_question'
                  ? 'Narasumber memilih jawab dengan suara atau mengetik di setiap pertanyaan.'
                  : 'Pertanyaan terbuka dijawab memakai rekaman suara seperti bawaan.'
            }
            drawerTitle="Metode Input Jawaban"
            drawerDescription="Tentukan apakah narasumber memakai suara saja, ketik teks saja, atau memilih sendiri di tiap pertanyaan."
            value={draft.openInputMode}
            options={OPEN_INPUT_MODE_OPTIONS}
            onValueChange={(nextMode) => onUpdateDraft({ openInputMode: nextMode })}
          />
        </GroupedList>
      </GroupedSection>

      <GroupedSection
        title="Batas Waktu & Penyimpanan"
        description="Durasi maksimal perekaman bawaan dan lama penyimpanan jawaban."
      >
        <GroupedList>
          <TopperAdjustRow
            itemProps={buildSearchTargetDomProps('builder-adv-max-sec', highlightedAnchorId)}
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
            itemProps={buildSearchTargetDomProps('builder-adv-retention', highlightedAnchorId)}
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
            itemProps={buildSearchTargetDomProps('builder-adv-selfie', highlightedAnchorId)}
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

      <InterviewOpeningSettingsSection
        interviewId={interviewId}
        draft={draft}
        highlightedAnchorId={highlightedAnchorId}
        onUpdateDraft={onUpdateDraft}
        getError={getError}
        onTouchField={onTouchField}
      />

      <GroupedSection
        title="Layar Persetujuan Awal"
        description="Informasi izin perekaman yang dibaca responden sebelum wawancara dimulai."
      >
        <GroupedList>
          <GroupedListItem className="space-y-4">
            <Field
              data-invalid={Boolean(consentTitleError)}
              {...buildSearchTargetDomProps('builder-adv-consent-title', highlightedAnchorId, 'rounded-lg')}
            >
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

            <Field
              data-invalid={Boolean(consentBodyError)}
              {...buildSearchTargetDomProps('builder-adv-consent-body', highlightedAnchorId, 'rounded-lg')}
            >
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

      <InterviewEndScreenSettingsSection
        interviewId={interviewId}
        draft={draft}
        highlightedAnchorId={highlightedAnchorId}
        onUpdateDraft={onUpdateDraft}
        getError={getError}
        onTouchField={onTouchField}
      />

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
