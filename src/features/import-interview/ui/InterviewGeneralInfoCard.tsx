'use client';

import { useRef, useState } from 'react';
import { InfoIcon } from 'lucide-react';
import { INTERVIEW_FIELD_LIMITS } from '@/entities/interview';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/shared/ui/input-group';
import { ScrubField } from '@/shared/ui/scrub-field';
import { Textarea } from '@/shared/ui/textarea';
import { TopperSelectRow, type TopperSelectOption } from '@/shared/ui/topper-select';
import { SettingToggleRow, TopperToggleAdjustRow } from '@/shared/ui/topper-setting-rows';
import { sanitizeSlugTyping, slugifyTitle, type InterviewBuilderDraft } from '../model/builder';
import { buildSearchTargetDomProps } from '../lib/builder-search-dom';

const LOCALE_OPTIONS: readonly TopperSelectOption<'id-ID' | 'en-US'>[] = [
  {
    value: 'id-ID',
    label: 'Bahasa Indonesia',
    description: 'Teks sistem, layar persetujuan, dan pengenalan suara Indonesia.',
  },
  {
    value: 'en-US',
    label: 'English',
    description: 'System copy, consent screen, and English speech recognition.',
  },
];

interface InterviewGeneralInfoCardProps {
  draft: InterviewBuilderDraft;
  autoMinutes: number;
  isEditingExisting: boolean;
  originalSlug?: string;
  existingSessionCount: number;
  highlightedAnchorId?: string | null;
  onTitleChange: (nextTitle: string) => void;
  onSlugChange: (nextSlug: string) => void;
  onSlugBlur: () => void;
  onUpdateDraft: (patch: Partial<InterviewBuilderDraft>) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

/**
 * General interview configuration section separating text identity fields from uniform
 * right-aligned preference rows (Topper selection, Topper-adjusted toggle, and direct toggle).
 */
export function InterviewGeneralInfoCard({
  draft,
  autoMinutes,
  isEditingExisting,
  originalSlug,
  existingSessionCount,
  highlightedAnchorId,
  onTitleChange,
  onSlugChange,
  onSlugBlur,
  onUpdateDraft,
  getError,
  onTouchField,
}: InterviewGeneralInfoCardProps) {
  const titleError = getError?.('title');
  const descriptionError = getError?.('description');
  const slugError = getError?.('slug');
  const manualMinutesError = getError?.('manualMinutes');

  const resolveInitialManualMinutes = () =>
    Number.isFinite(draft.manualMinutes) &&
    draft.manualMinutes >= INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MIN
      ? Math.round(draft.manualMinutes)
      : 5;

  const [stagedMinutes, setStagedMinutes] = useState<number>(resolveInitialManualMinutes);
  const stagedMinutesRef = useRef<number>(stagedMinutes);

  const effectiveSlug = draft.slug || slugifyTitle(draft.title);
  const slugChangedWithSessions =
    isEditingExisting &&
    existingSessionCount > 0 &&
    Boolean(originalSlug) &&
    effectiveSlug !== originalSlug;

  return (
    <GroupedSection
      title="Informasi Umum"
      description="Judul, tautan responden, bahasa utama, dan preferensi pembuka."
    >
      <GroupedList>
        <GroupedListItem className="space-y-4">
          <Field
            data-invalid={Boolean(titleError)}
            {...buildSearchTargetDomProps('iv-title', highlightedAnchorId, 'rounded-lg')}
          >
            <FieldLabel htmlFor="iv-title">Judul Wawancara</FieldLabel>
            <Input
              id="iv-title"
              placeholder="Contoh: Survei Pengalaman Pengguna Aplikasi"
              value={draft.title}
              aria-invalid={Boolean(titleError) || undefined}
              onChange={(e) => onTitleChange(e.target.value)}
              onBlur={() => onTouchField?.('title')}
            />
            <FieldError errors={titleError ? [{ message: titleError }] : undefined} />
          </Field>

          <Field
            data-invalid={Boolean(descriptionError)}
            {...buildSearchTargetDomProps('iv-desc', highlightedAnchorId, 'rounded-lg')}
          >
            <FieldLabel htmlFor="iv-desc">Deskripsi Singkat (opsional)</FieldLabel>
            <Textarea
              id="iv-desc"
              rows={2}
              placeholder="Contoh: Penilaian singkat layanan pendaftaran rawat jalan"
              value={draft.description}
              aria-invalid={Boolean(descriptionError) || undefined}
              onChange={(e) => onUpdateDraft({ description: e.target.value })}
              onBlur={() => onTouchField?.('description')}
            />
            <FieldError errors={descriptionError ? [{ message: descriptionError }] : undefined} />
          </Field>

          <Field
            data-invalid={Boolean(slugError)}
            {...buildSearchTargetDomProps('iv-slug', highlightedAnchorId, 'rounded-lg')}
          >
            <FieldLabel htmlFor="iv-slug">Slug Tautan Narasumber</FieldLabel>
            <InputGroup className="h-10">
              <InputGroupAddon className="bg-muted/60 pr-2 text-xs">/i/</InputGroupAddon>
              <InputGroupInput
                id="iv-slug"
                placeholder="Contoh: survei-pengalaman-pengguna"
                value={draft.slug}
                aria-invalid={Boolean(slugError) || undefined}
                onChange={(e) => onSlugChange(sanitizeSlugTyping(e.target.value))}
                onBlur={() => {
                  onSlugBlur();
                  onTouchField?.('slug');
                }}
              />
            </InputGroup>
            <FieldDescription>
              Huruf kecil, angka, dan tanda hubung (-). Digunakan sebagai alamat link wawancara.
            </FieldDescription>
            <FieldError errors={slugError ? [{ message: slugError }] : undefined} />
          </Field>

          {slugChangedWithSessions && (
            <Alert>
              <InfoIcon />
              <AlertDescription>
                Mengubah tautan akan membuat alamat lama (/i/{originalSlug}) tidak dapat diakses
                lagi setelah disimpan. Data {existingSessionCount} sesi sebelumnya tetap aman.
              </AlertDescription>
            </Alert>
          )}
        </GroupedListItem>
      </GroupedList>

      <GroupedList>
        <TopperSelectRow
          itemProps={buildSearchTargetDomProps('builder-pref-locale', highlightedAnchorId)}
          title="Bahasa Utama"
          description="Layar persetujuan, teks sistem, dan suara."
          drawerTitle="Bahasa Utama"
          drawerDescription="Pilih bahasa yang digunakan untuk teks sistem dan pengenalan suara."
          value={draft.locale}
          options={LOCALE_OPTIONS}
          onValueChange={(nextLocale) => onUpdateDraft({ locale: nextLocale })}
        />

        <TopperToggleAdjustRow
          itemProps={buildSearchTargetDomProps('builder-pref-duration', highlightedAnchorId)}
          title="Atur perkiraan durasi secara manual"
          description={
            draft.durationMode === 'auto'
              ? `Nonaktif, dihitung otomatis (~${autoMinutes} menit).`
              : `Perkiraan durasi diset ke ${draft.manualMinutes} menit.`
          }
          checked={draft.durationMode === 'manual'}
          valueLabel={`${draft.manualMinutes} mnt`}
          drawerTitle="Perkiraan Durasi Manual"
          drawerDescription="Atur estimasi waktu pengerjaan yang tampil di halaman pembuka."
          switchAriaLabel="Atur perkiraan durasi secara manual"
          error={manualMinutesError}
          onPrepareOpen={() => {
            const initial = resolveInitialManualMinutes();
            stagedMinutesRef.current = initial;
            setStagedMinutes(initial);
          }}
          onDisable={() => onUpdateDraft({ durationMode: 'auto' })}
          onConfirmSave={() => {
            const clamped = Math.max(
              INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MIN,
              Math.min(
                INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MAX,
                Math.round(stagedMinutesRef.current),
              ),
            );
            onUpdateDraft({ durationMode: 'manual', manualMinutes: clamped });
            onTouchField?.('manualMinutes');
            return true;
          }}
        >
          <Field data-invalid={Boolean(manualMinutesError)}>
            <ScrubField
              id="iv-manual-minutes"
              label="Durasi"
              suffix="mnt"
              value={stagedMinutes}
              defaultValue={5}
              min={INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MIN}
              max={INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MAX}
              step={1}
              coarseMultiplier={5}
              fineMultiplier={1}
              sensitivity={4}
              invalid={Boolean(manualMinutesError)}
              onChange={(next) => {
                stagedMinutesRef.current = next;
                setStagedMinutes(next);
              }}
              className="w-full"
            />
            <FieldDescription>
              Rentang {INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MIN} sampai{' '}
              {INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MAX} menit.
            </FieldDescription>
            <FieldError
              errors={manualMinutesError ? [{ message: manualMinutesError }] : undefined}
            />
          </Field>
        </TopperToggleAdjustRow>

        <SettingToggleRow
          itemProps={buildSearchTargetDomProps('builder-pref-name', highlightedAnchorId)}
          title="Tanyakan nama narasumber"
          description="Minta nama responden di awal untuk identifikasi jawaban."
          checked={draft.collectRespondentName}
          ariaLabel="Tanyakan nama narasumber"
          onCheckedChange={(checked) => onUpdateDraft({ collectRespondentName: checked })}
        />

        <SettingToggleRow
          itemProps={buildSearchTargetDomProps('builder-pref-age', highlightedAnchorId)}
          title="Tanyakan umur narasumber"
          description="Minta umur responden (dalam tahun) secara opsional di layar pembuka."
          checked={draft.collectRespondentAge}
          ariaLabel="Tanyakan umur narasumber"
          onCheckedChange={(checked) => onUpdateDraft({ collectRespondentAge: checked })}
        />
      </GroupedList>
    </GroupedSection>
  );
}
