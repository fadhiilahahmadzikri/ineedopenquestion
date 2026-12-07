'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { SaveIcon } from 'lucide-react';
import type { InterviewDefinition } from '@/entities/interview';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { formatArchivePlatformLabel } from '@/shared/i18n';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/shared/ui/accordion';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { Checkbox } from '@/shared/ui/checkbox';
import { Field, FieldDescription, FieldLabel } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/shared/ui/select';
import { Spinner } from '@/shared/ui/spinner';
import { Switch } from '@/shared/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { publishInterviewClient } from '../api/interview.client';
import {
  builderDraftToDefinition,
  createEmptyBuilderDraft,
  definitionToBuilderDraft,
  previewEstimatedMinutes,
  slugifyTitle,
  validateBuilderDraftHuman,
  type InterviewBuilderDraft,
} from '../model/builder';
import { JsonDropzoneImporter } from './JsonDropzoneImporter';
import { QuestionListEditor } from './QuestionListEditor';

export interface SelectableWebhookDestination {
  id: string;
  name: string;
  platform: 'discord_webhook' | 'telegram_bot' | 'generic_webhook';
  maskedTarget: string;
  isEnabled: boolean;
}

interface InterviewBuilderFormProps {
  initialDefinition?: InterviewDefinition | null;
  availableDestinations: SelectableWebhookDestination[];
  initialLinkedDestinationIds?: string[];
  lockSlug?: boolean;
}

export function InterviewBuilderForm({
  initialDefinition,
  availableDestinations,
  initialLinkedDestinationIds = [],
  lockSlug = false,
}: InterviewBuilderFormProps) {
  const router = useRouter();
  const [draft, setDraft] = useState<InterviewBuilderDraft>(() =>
    initialDefinition ? definitionToBuilderDraft(initialDefinition) : createEmptyBuilderDraft(),
  );
  const [slugTouched, setSlugTouched] = useState(Boolean(initialDefinition));
  const [linkedDestIds, setLinkedDestIds] = useState<string[]>(initialLinkedDestinationIds);

  const [activeTab, setActiveTab] = useState<'visual' | 'json'>('visual');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const autoMinutes = previewEstimatedMinutes(draft);

  function handleTitleChange(nextTitle: string) {
    setDraft((prev) => ({
      ...prev,
      title: nextTitle,
      slug: !lockSlug && !slugTouched ? slugifyTitle(nextTitle) : prev.slug,
    }));
  }

  function toggleLinkedDestination(id: string, checked: boolean) {
    setLinkedDestIds((prev) =>
      checked ? [...new Set([...prev, id])] : prev.filter((item) => item !== id),
    );
  }

  async function publishDefinition(def: InterviewDefinition) {
    setSubmitting(true);
    setFeedback(null);
    try {
      const payload: InterviewDefinition =
        lockSlug && initialDefinition ? { ...def, slug: initialDefinition.slug } : def;
      const res = await publishInterviewClient({
        definition: payload,
        destinationIds: linkedDestIds,
      });
      setFeedback({
        kind: 'ok',
        text: res.unchanged
          ? 'Wawancara tersimpan (tidak ada perubahan alur).'
          : `Wawancara berhasil diterbitkan (versi ${res.version}).`,
      });
      router.push(PAGE_ROUTES.ADMIN_INTERVIEW(res.interviewId));
      router.refresh();
    } catch (error) {
      setFeedback({
        kind: 'err',
        text: error instanceof ApiHttpError ? error.message : 'Gagal menyimpan wawancara.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  async function submitVisual(e: FormEvent) {
    e.preventDefault();
    const humanErr = validateBuilderDraftHuman(draft);
    if (humanErr) {
      setFeedback({ kind: 'err', text: humanErr });
      return;
    }

    await publishDefinition(builderDraftToDefinition(draft));
  }

  function handleLoadJsonToVisual(def: InterviewDefinition) {
    const nextDraft = definitionToBuilderDraft(def);
    if (lockSlug && initialDefinition) {
      nextDraft.slug = initialDefinition.slug;
    }
    setDraft(nextDraft);
    setSlugTouched(true);
    setActiveTab('visual');
    setFeedback({ kind: 'ok', text: 'Template JSON dimuat ke Editor Visual. Silakan periksa lalu simpan.' });
  }

  const initialJsonString = initialDefinition ? JSON.stringify(initialDefinition, null, 2) : '';

  return (
    <Tabs
      value={activeTab}
      onValueChange={(v) => {
        if (v === 'visual' || v === 'json') {
          setActiveTab(v);
        }
      }}
    >
      <TabsList>
        <TabsTrigger value="visual">Editor Visual</TabsTrigger>
        <TabsTrigger value="json">Impor JSON</TabsTrigger>
      </TabsList>

      {feedback ? (
        <Alert variant={feedback.kind === 'err' ? 'destructive' : 'default'} className="mt-4">
          <AlertDescription>{feedback.text}</AlertDescription>
        </Alert>
      ) : null}

      <TabsContent value="visual" className="pt-4">
        <form onSubmit={submitVisual} className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Informasi Umum</CardTitle>
              <CardDescription>
                Setiap wawancara memiliki tautan unik `/i/...` untuk dibagikan langsung ke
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
                    onChange={(e) => handleTitleChange(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="iv-slug">Alamat Tautan Publik</FieldLabel>
                  <Input
                    id="iv-slug"
                    disabled={lockSlug}
                    placeholder="survei-pengalaman-pengguna"
                    value={draft.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setDraft((prev) => ({ ...prev, slug: slugifyTitle(e.target.value) }));
                    }}
                  />
                  <FieldDescription>
                    Tautan: <code>/i/{draft.slug || slugifyTitle(draft.title)}</code>
                  </FieldDescription>
                </Field>
              </div>

              <Field>
                <FieldLabel htmlFor="iv-desc">Deskripsi Singkat</FieldLabel>
                <Input
                  id="iv-desc"
                  placeholder="Jelaskan singkat tujuan wawancara ini..."
                  value={draft.description}
                  onChange={(e) => setDraft((prev) => ({ ...prev, description: e.target.value }))}
                />
              </Field>

              <div className="grid gap-4 sm:grid-cols-2">
                <Field>
                  <FieldLabel>Bahasa Suara &amp; Tombol Sistem</FieldLabel>
                  <Select
                    value={draft.locale}
                    onValueChange={(value) => {
                      if (value === 'id-ID' || value === 'en-US') {
                        setDraft((prev) => ({ ...prev, locale: value }));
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
                    Mengatur bahasa pengenalan suara &amp; tombol layar narasumber (teks pertanyaan
                    tetap mengikuti bahasa yang Anda ketik).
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
                          setDraft((prev) => ({
                            ...prev,
                            durationMode: checked ? 'auto' : 'manual',
                          }))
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
                            setDraft((prev) => ({
                              ...prev,
                              manualMinutes: Math.max(1, Number.parseInt(e.target.value, 10) || 1),
                            }))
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
                    Menampilkan kolom opsional di layar pembuka agar tiap sesi mudah dibedakan di
                    tabel admin.
                  </span>
                </div>
                <Switch
                  checked={draft.collectRespondentName}
                  aria-label="Minta nama panggilan sebelum mulai"
                  onCheckedChange={(checked) =>
                    setDraft((prev) => ({ ...prev, collectRespondentName: checked }))
                  }
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pertanyaan Wawancara</CardTitle>
            </CardHeader>
            <CardContent>
              <QuestionListEditor
                questions={draft.questions}
                defaultMaxAnswerSeconds={draft.defaultMaxAnswerSeconds}
                onChange={(nextQuestions) =>
                  setDraft((prev) => ({ ...prev, questions: nextQuestions }))
                }
              />
            </CardContent>
          </Card>

          <Card>
            <CardContent className="pt-4">
              <Accordion>
                <AccordionItem value="advanced-settings" className="border-b-0">
                  <AccordionTrigger className="py-1 text-sm font-medium">
                    Pengaturan Lanjutan (Layar Pembuka, Penutup, Batas Rekam &amp; Retensi)
                  </AccordionTrigger>
                  <AccordionContent className="flex flex-col gap-4 pt-3">
                    <div className="grid gap-4 sm:grid-cols-3">
                      <Field>
                        <FieldLabel htmlFor="iv-max-sec">Batas Rekam Bawaan (detik)</FieldLabel>
                        <Input
                          id="iv-max-sec"
                          type="number"
                          min={10}
                          max={300}
                          value={draft.defaultMaxAnswerSeconds}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              defaultMaxAnswerSeconds: Math.min(
                                300,
                                Math.max(10, Number.parseInt(e.target.value, 10) || 90),
                              ),
                            }))
                          }
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="iv-retention">Simpan Data (hari)</FieldLabel>
                        <Input
                          id="iv-retention"
                          type="number"
                          min={1}
                          max={3650}
                          value={draft.retentionDays}
                          onChange={(e) =>
                            setDraft((prev) => ({
                              ...prev,
                              retentionDays: Math.min(
                                3650,
                                Math.max(1, Number.parseInt(e.target.value, 10) || 365),
                              ),
                            }))
                          }
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="iv-consent-ver">Versi Persetujuan</FieldLabel>
                        <Input
                          id="iv-consent-ver"
                          value={draft.consentVersion}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, consentVersion: e.target.value }))
                          }
                        />
                      </Field>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field>
                        <FieldLabel htmlFor="iv-consent-title">Judul Layar Pembuka</FieldLabel>
                        <Input
                          id="iv-consent-title"
                          value={draft.consentTitle}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, consentTitle: e.target.value }))
                          }
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="iv-end-title">Judul Layar Terima Kasih</FieldLabel>
                        <Input
                          id="iv-end-title"
                          value={draft.endTitle}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, endTitle: e.target.value }))
                          }
                        />
                      </Field>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field>
                        <FieldLabel htmlFor="iv-consent-body">Teks Persetujuan Perekaman</FieldLabel>
                        <Input
                          id="iv-consent-body"
                          value={draft.consentBody}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, consentBody: e.target.value }))
                          }
                        />
                      </Field>
                      <Field>
                        <FieldLabel htmlFor="iv-end-msg">Pesan Penutup</FieldLabel>
                        <Input
                          id="iv-end-msg"
                          value={draft.endMessage}
                          onChange={(e) =>
                            setDraft((prev) => ({ ...prev, endMessage: e.target.value }))
                          }
                        />
                      </Field>
                    </div>

                    <div className="flex flex-wrap gap-5 pt-1 text-sm">
                      <label className="flex items-center gap-2">
                        <Checkbox
                          checked={draft.perAnswerConfirm}
                          onCheckedChange={(c) =>
                            setDraft((prev) => ({ ...prev, perAnswerConfirm: c === true }))
                          }
                        />
                        <span>Konfirmasi tiap jawaban sebelum lanjut</span>
                      </label>
                      <label className="flex items-center gap-2">
                        <Checkbox
                          checked={draft.finalReview}
                          onCheckedChange={(c) =>
                            setDraft((prev) => ({ ...prev, finalReview: c === true }))
                          }
                        />
                        <span>Tampilkan ringkasan akhir sebelum selesai</span>
                      </label>
                    </div>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Tujuan Pengiriman Audio (Opsional)</CardTitle>
              <CardDescription>
                Pilih satu atau beberapa Discord Webhook / Bot Telegram untuk mengarsipkan rekaman
                dari wawancara ini.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {availableDestinations.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  Belum ada webhook atau Bot Telegram yang ditambahkan. Anda bisa menambahkannya
                  nanti di menu Integrasi Webhook.
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  {availableDestinations.map((dest) => (
                    <div
                      key={dest.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border p-3"
                    >
                      <div className="flex flex-col gap-0.5">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium">{dest.name}</span>
                          <Badge variant="secondary">
                            {formatArchivePlatformLabel(dest.platform)}
                          </Badge>
                          {!dest.isEnabled ? <Badge variant="outline">Nonaktif</Badge> : null}
                        </div>
                        <span className="text-xs text-muted-foreground">{dest.maskedTarget}</span>
                      </div>
                      <Switch
                        checked={linkedDestIds.includes(dest.id)}
                        aria-label={`Hubungkan ke ${dest.name}`}
                        onCheckedChange={(checked) => toggleLinkedDestination(dest.id, checked)}
                      />
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button type="submit" size="lg" disabled={submitting}>
              {submitting ? <Spinner data-icon="inline-start" /> : <SaveIcon data-icon="inline-start" />}
              {initialDefinition ? 'Simpan & Terbitkan Perubahan' : 'Terbitkan Wawancara'}
            </Button>
          </div>
        </form>
      </TabsContent>

      <TabsContent value="json" className="pt-4">
        <JsonDropzoneImporter
          initialJson={initialJsonString}
          submitting={submitting}
          onLoadToVisual={handleLoadJsonToVisual}
          onPublishJson={publishDefinition}
        />
      </TabsContent>
    </Tabs>
  );
}
