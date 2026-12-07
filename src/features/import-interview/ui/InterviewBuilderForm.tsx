'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { SaveIcon } from 'lucide-react';
import type { InterviewDefinition } from '@/entities/interview';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { formatArchivePlatformLabel } from '@/shared/i18n';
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

  const [rawJson, setRawJson] = useState(() =>
    initialDefinition ? JSON.stringify(initialDefinition, null, 2) : '',
  );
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

  async function submitVisual(e: FormEvent) {
    e.preventDefault();
    const humanErr = validateBuilderDraftHuman(draft);
    if (humanErr) {
      setFeedback({ kind: 'err', text: humanErr });
      return;
    }

    setSubmitting(true);
    setFeedback(null);
    try {
      const def = builderDraftToDefinition(draft);
      const res = await publishInterviewClient({
        definition: def,
        destinationIds: linkedDestIds,
      });
      setFeedback({
        kind: 'ok',
        text: res.unchanged
          ? `Wawancara tersimpan (tidak ada perubahan alur).`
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

  async function submitRawJson() {
    setSubmitting(true);
    setFeedback(null);
    try {
      const parsed = JSON.parse(rawJson);
      const res = await publishInterviewClient({
        definition: parsed,
        destinationIds: linkedDestIds,
      });
      setFeedback({
        kind: 'ok',
        text: `Berhasil diterbitkan (versi ${res.version}).`,
      });
      router.push(PAGE_ROUTES.ADMIN_INTERVIEW(res.interviewId));
      router.refresh();
    } catch (error) {
      setFeedback({
        kind: 'err',
        text:
          error instanceof ApiHttpError
            ? error.message
            : error instanceof Error
              ? error.message
              : 'Format teks JSON belum valid.',
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Tabs
      value={activeTab}
      onValueChange={(v) => {
        if (v === 'visual' || v === 'json') {
          if (v === 'json' && !rawJson.trim()) {
            setRawJson(JSON.stringify(builderDraftToDefinition(draft), null, 2));
          }
          setActiveTab(v);
        }
      }}
    >
      <TabsList>
        <TabsTrigger value="visual">Editor Visual</TabsTrigger>
        <TabsTrigger value="json">Mode Lanjutan (JSON)</TabsTrigger>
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
                Atur judul, deskripsi, bahasa, dan perkiraan waktu untuk narasumber.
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
                  <FieldLabel>Bahasa Narasumber</FieldLabel>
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
            <CardHeader>
              <CardTitle className="text-base">Pembuka, Penutup &amp; Pengaturan</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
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
                    onChange={(e) => setDraft((prev) => ({ ...prev, endTitle: e.target.value }))}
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
                    onChange={(e) => setDraft((prev) => ({ ...prev, endMessage: e.target.value }))}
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
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Mode Lanjutan (Impor JSON)</CardTitle>
            <CardDescription>
              Tempel definisi wawancara berformat JSON bila Anda membuatnya secara eksternal.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <textarea
              rows={14}
              value={rawJson}
              onChange={(e) => setRawJson(e.target.value)}
              placeholder='{"schemaVersion": 1, ...}'
              className="w-full rounded-lg border border-input bg-background p-3 font-mono text-xs text-foreground outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            />
            <Button
              type="button"
              onClick={() => void submitRawJson()}
              disabled={!rawJson.trim() || submitting}
              className="self-start"
            >
              {submitting ? <Spinner data-icon="inline-start" /> : null}
              Simpan &amp; Terbitkan JSON
            </Button>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
