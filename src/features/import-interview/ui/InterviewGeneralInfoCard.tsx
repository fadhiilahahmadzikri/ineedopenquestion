'use client';

import { InfoIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Field, FieldDescription, FieldLabel } from '@/shared/ui/field';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { Input } from '@/shared/ui/input';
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
}: InterviewGeneralInfoCardProps) {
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
          <Field>
            <FieldLabel htmlFor="iv-title">Judul Wawancara</FieldLabel>
            <Input
              id="iv-title"
              required
              placeholder="Contoh: Survei Pengalaman Pengguna Aplikasi"
              value={draft.title}
              onChange={(e) => onTitleChange(e.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="iv-desc">Deskripsi Singkat (opsional)</FieldLabel>
            <Textarea
              id="iv-desc"
              rows={2}
              placeholder="Jelaskan singkat tujuan wawancara ini..."
              value={draft.description}
              onChange={(e) => onUpdateDraft({ description: e.target.value })}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="iv-slug">Slug Tautan Narasumber</FieldLabel>
            <div className="flex items-center">
              <span className="inline-flex h-10 shrink-0 items-center rounded-l-lg border border-r-0 border-input bg-muted/60 px-3 font-mono text-xs text-muted-foreground">
                /i/
              </span>
              <Input
                id="iv-slug"
                placeholder="survei-pengalaman-pengguna"
                value={draft.slug}
                onChange={(e) => onSlugChange(sanitizeSlugTyping(e.target.value))}
                onBlur={onSlugBlur}
                className="rounded-l-none font-mono"
              />
            </div>
            <FieldDescription>
              Huruf kecil, angka, dan tanda hubung (-). Digunakan sebagai alamat link wawancara.
            </FieldDescription>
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
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={1}
                  max={120}
                  aria-label="Durasi manual dalam menit"
                  className="w-20"
                  value={draft.manualMinutes}
                  onChange={(e) =>
                    onUpdateDraft({
                      manualMinutes: Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                    })
                  }
                />
                <span className="text-xs text-muted-foreground">menit</span>
              </div>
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
