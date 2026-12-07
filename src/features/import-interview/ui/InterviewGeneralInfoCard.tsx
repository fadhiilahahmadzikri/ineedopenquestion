'use client';

import { InfoIcon } from 'lucide-react';
import { INTERVIEW_FIELD_LIMITS } from '@/entities/interview';
import { formatNumberInput, parseNumberInput } from '@/shared/model';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Field, FieldDescription, FieldError, FieldLabel } from '@/shared/ui/field';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
import { InputGroup, InputGroupAddon, InputGroupInput } from '@/shared/ui/input-group';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';
import { Textarea } from '@/shared/ui/textarea';
import { sanitizeSlugTyping, slugifyTitle, type InterviewBuilderDraft } from '../model/builder';

interface InterviewGeneralInfoCardProps {
  draft: InterviewBuilderDraft;
  autoMinutes: number;
  isEditingExisting: boolean;
  originalSlug?: string;
  existingSessionCount: number;
  onTitleChange: (nextTitle: string) => void;
  onSlugChange: (nextSlug: string) => void;
  onSlugBlur: () => void;
  onUpdateDraft: (patch: Partial<InterviewBuilderDraft>) => void;
  getError?: (path: string) => string | undefined;
  onTouchField?: (path: string) => void;
}

/** Flat grouped section for interview identity, share slug, locale, duration estimate, and respondent name collection. */
export function InterviewGeneralInfoCard({
  draft,
  autoMinutes,
  isEditingExisting,
  originalSlug,
  existingSessionCount,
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
  const effectiveSlug = draft.slug || slugifyTitle(draft.title);
  const slugChangedWithSessions =
    isEditingExisting &&
    existingSessionCount > 0 &&
    Boolean(originalSlug) &&
    effectiveSlug !== originalSlug;

  return (
    <GroupedSection
      title="Informasi Umum"
      description="Judul, tautan responden, bahasa utama, dan identitas pembuka wawancara."
    >
      <GroupedList>
        <GroupedListItem className="space-y-4">
          <Field data-invalid={Boolean(titleError)}>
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

          <Field data-invalid={Boolean(descriptionError)}>
            <FieldLabel htmlFor="iv-desc">Deskripsi Singkat (opsional)</FieldLabel>
            <Textarea
              id="iv-desc"
              rows={2}
              placeholder="Jelaskan singkat tujuan wawancara ini..."
              value={draft.description}
              aria-invalid={Boolean(descriptionError) || undefined}
              onChange={(e) => onUpdateDraft({ description: e.target.value })}
              onBlur={() => onTouchField?.('description')}
            />
            <FieldError errors={descriptionError ? [{ message: descriptionError }] : undefined} />
          </Field>

          <Field data-invalid={Boolean(slugError)}>
            <FieldLabel htmlFor="iv-slug">Slug Tautan Narasumber</FieldLabel>
            <InputGroup className="h-10">
              <InputGroupAddon className="bg-muted/60 pr-2 font-mono text-xs">/i/</InputGroupAddon>
              <InputGroupInput
                id="iv-slug"
                placeholder="survei-pengalaman-pengguna"
                value={draft.slug}
                aria-invalid={Boolean(slugError) || undefined}
                onChange={(e) => onSlugChange(sanitizeSlugTyping(e.target.value))}
                onBlur={() => {
                  onSlugBlur();
                  onTouchField?.('slug');
                }}
                className="font-mono"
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

        <GroupedListItem className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-foreground">Bahasa Utama</p>
            <p className="text-xs text-muted-foreground">
              Digunakan untuk layar persetujuan, teks sistem, dan pengenalan suara.
            </p>
          </div>
          <Select
            value={draft.locale}
            onValueChange={(value) => {
              if (value === 'id-ID' || value === 'en-US') {
                onUpdateDraft({ locale: value });
              }
            }}
          >
            <SelectTrigger className="w-full sm:w-52" aria-label="Bahasa Utama">
              <SelectValue>
                {draft.locale === 'en-US' ? 'English' : 'Bahasa Indonesia'}
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="id-ID">Bahasa Indonesia</SelectItem>
              <SelectItem value="en-US">English</SelectItem>
            </SelectContent>
          </Select>
        </GroupedListItem>

        <GroupedListItem className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-foreground">Hitung Perkiraan Durasi Otomatis</p>
            <p className="text-xs text-muted-foreground">
              {draft.durationMode === 'auto'
                ? `Dihitung otomatis dari jumlah pertanyaan (~${autoMinutes} menit).`
                : 'Menggunakan durasi manual untuk ditampilkan di halaman pembuka.'}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {draft.durationMode === 'manual' && (
              <Field data-invalid={Boolean(manualMinutesError)} className="w-fit">
                <InputGroup className="h-9 w-36">
                  <InputGroupInput
                    type="number"
                    min={INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MIN}
                    max={INTERVIEW_FIELD_LIMITS.ESTIMATED_MINUTES_MAX}
                    aria-label="Durasi manual dalam menit"
                    aria-invalid={Boolean(manualMinutesError) || undefined}
                    value={formatNumberInput(draft.manualMinutes)}
                    onChange={(e) =>
                      onUpdateDraft({
                        manualMinutes: parseNumberInput(e.target.value),
                      })
                    }
                    onBlur={() => onTouchField?.('manualMinutes')}
                  />
                  <InputGroupAddon align="inline-end" className="text-xs">
                    menit
                  </InputGroupAddon>
                </InputGroup>
                <FieldError
                  errors={manualMinutesError ? [{ message: manualMinutesError }] : undefined}
                />
              </Field>
            )}
            <Switch
              checked={draft.durationMode === 'auto'}
              aria-label="Hitung durasi otomatis"
              onCheckedChange={(checked) =>
                onUpdateDraft({ durationMode: checked ? 'auto' : 'manual' })
              }
            />
          </div>
        </GroupedListItem>

        <GroupedListItem interactive className="flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <p className="text-sm font-medium text-foreground">
              Tanyakan nama panggilan / lengkap narasumber di awal
            </p>
            <p className="text-xs text-muted-foreground">
              Memudahkan pencarian &amp; identifikasi responden pada daftar jawaban.
            </p>
          </div>
          <Switch
            checked={draft.collectRespondentName}
            aria-label="Tanyakan nama narasumber"
            onCheckedChange={(checked) => onUpdateDraft({ collectRespondentName: checked })}
          />
        </GroupedListItem>
      </GroupedList>
    </GroupedSection>
  );
}
