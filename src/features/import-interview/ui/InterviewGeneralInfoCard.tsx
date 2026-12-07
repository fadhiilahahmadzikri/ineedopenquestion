'use client';

import { InfoIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Field, FieldDescription, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Switch } from '@/shared/ui/switch';
import { sanitizeSlugTyping, slugifyTitle, type InterviewBuilderDraft } from '../model/builder';
import { InterviewShareLinkBox } from './InterviewShareLinkBox';

interface InterviewGeneralInfoCardProps {
  draft: InterviewBuilderDraft;
  autoMinutes: number;
  isEditingExisting: boolean;
  isPublished: boolean;
  originalSlug?: string;
  existingSessionCount: number;
  onTitleChange: (nextTitle: string) => void;
  onSlugChange: (nextSlug: string) => void;
  onSlugBlur: () => void;
  onUpdateDraft: (patch: Partial<InterviewBuilderDraft>) => void;
}

/** General interview metadata card including editable public slug and duration config. */
export function InterviewGeneralInfoCard({
  draft,
  autoMinutes,
  isEditingExisting,
  isPublished,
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
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Informasi Umum</CardTitle>
        <CardDescription>
          Setiap wawancara memiliki tautan khususnya sendiri (`/i/...`) untuk dibagikan langsung ke
          narasumber.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel htmlFor="iv-title">Nama Wawancara</FieldLabel>
            <Input
              id="iv-title"
              required
              placeholder="Contoh: Survei Pengalaman Pengguna Aplikasi"
              value={draft.title}
              onChange={(e) => onTitleChange(e.target.value)}
            />
          </Field>

          <Field>
            <FieldLabel htmlFor="iv-slug">Alamat Tautan Publik (Slug)</FieldLabel>
            <div className="flex items-center">
              <span className="inline-flex h-9 shrink-0 items-center rounded-l-md border border-r-0 border-input bg-muted px-2.5 font-mono text-xs text-muted-foreground">
                /i/
              </span>
              <Input
                id="iv-slug"
                className="rounded-l-none font-mono"
                placeholder="survei-pengalaman-pengguna"
                value={draft.slug}
                onChange={(e) => onSlugChange(sanitizeSlugTyping(e.target.value))}
                onBlur={onSlugBlur}
              />
            </div>
            <FieldDescription>
              Hanya huruf kecil, angka, dan tanda hubung (contoh: <code>pasien-klinik-v2</code>).
            </FieldDescription>
          </Field>
        </div>

        {isEditingExisting ? (
          <InterviewShareLinkBox slug={effectiveSlug} isPublished={isPublished} compact />
        ) : (
          <p className="text-xs text-muted-foreground">
            Tautan narasumber setelah diterbitkan:{' '}
            <code className="font-mono text-foreground">/i/{effectiveSlug}</code>
          </p>
        )}

        {slugChangedWithSessions ? (
          <Alert>
            <InfoIcon className="size-4" aria-hidden="true" />
            <AlertDescription>
              Tautan lama (<code className="font-mono">/i/{originalSlug}</code>) tidak akan aktif
              lagi setelah perubahan disimpan. Data {existingSessionCount} sesi sebelumnya tetap
              tersimpan aman pada wawancara ini.
            </AlertDescription>
          </Alert>
        ) : null}

        <Field>
          <FieldLabel htmlFor="iv-desc">Deskripsi Singkat</FieldLabel>
          <Input
            id="iv-desc"
            placeholder="Jelaskan singkat tujuan wawancara ini..."
            value={draft.description}
            onChange={(e) => onUpdateDraft({ description: e.target.value })}
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field>
            <FieldLabel>Bahasa Suara &amp; Tombol Sistem</FieldLabel>
            <Select
              value={draft.locale}
              onValueChange={(value) => {
                if (value === 'id-ID' || value === 'en-US') {
                  onUpdateDraft({ locale: value });
                }
              }}
            >
              <SelectTrigger className="w-full">
                <SelectValue>
                  {draft.locale === 'en-US' ? 'English' : 'Bahasa Indonesia'}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="id-ID">Bahasa Indonesia</SelectItem>
                <SelectItem value="en-US">English</SelectItem>
              </SelectContent>
            </Select>
            <FieldDescription>
              Mengatur bahasa pengenalan suara &amp; tombol layar narasumber (teks pertanyaan tetap
              mengikuti bahasa yang Anda ketik).
            </FieldDescription>
          </Field>

          <Field>
            <FieldLabel>Perkiraan Durasi</FieldLabel>
            <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span>
                  {draft.durationMode === 'auto'
                    ? `Hitung otomatis (~${autoMinutes} menit)`
                    : 'Atur angka manual'}
                </span>
                <Switch
                  checked={draft.durationMode === 'auto'}
                  aria-label="Hitung durasi otomatis"
                  onCheckedChange={(checked) =>
                    onUpdateDraft({ durationMode: checked ? 'auto' : 'manual' })
                  }
                />
              </div>
              {draft.durationMode === 'manual' ? (
                <div className="flex items-center gap-2">
                  <Input
                    type="number"
                    min={1}
                    max={120}
                    className="w-24"
                    value={draft.manualMinutes}
                    onChange={(e) =>
                      onUpdateDraft({
                        manualMinutes: Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                      })
                    }
                  />
                  <span className="text-xs text-muted-foreground">menit</span>
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">
                  Dihitung dinamis berdasarkan rata-rata {draft.questions.length} pertanyaan.
                </p>
              )}
            </div>
          </Field>
        </div>

        <div className="flex items-center justify-between gap-3 rounded-lg border border-border px-3.5 py-2.5 text-sm">
          <div className="flex flex-col">
            <span className="font-medium">Minta nama panggilan sebelum mulai</span>
            <span className="text-xs text-muted-foreground">
              Menampilkan kolom opsional di layar pembuka agar tiap sesi mudah dibedakan di tabel
              admin.
            </span>
          </div>
          <Switch
            checked={draft.collectRespondentName}
            aria-label="Minta nama panggilan sebelum mulai"
            onCheckedChange={(checked) => onUpdateDraft({ collectRespondentName: checked })}
          />
        </div>
      </CardContent>
    </Card>
  );
}
