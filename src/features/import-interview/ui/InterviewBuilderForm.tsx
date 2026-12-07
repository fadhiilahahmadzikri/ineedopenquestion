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
import { Spinner } from '@/shared/ui/spinner';
import { Switch } from '@/shared/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { publishInterviewClient } from '../api/interview.client';
import {
  builderDraftToDefinition,
  createEmptyBuilderDraft,
  definitionToBuilderDraft,
  previewEstimatedMinutes,
  sanitizeSlugTyping,
  slugifyTitle,
  validateBuilderDraftHuman,
  type InterviewBuilderDraft,
} from '../model/builder';
import { InterviewAdvancedSettingsCard } from './InterviewAdvancedSettingsCard';
import { InterviewGeneralInfoCard } from './InterviewGeneralInfoCard';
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
  interviewId?: string;
  initialDefinition?: InterviewDefinition | null;
  initialStatus?: 'draft' | 'published' | 'archived';
  existingSessionCount?: number;
  availableDestinations: SelectableWebhookDestination[];
  initialLinkedDestinationIds?: string[];
}

export function InterviewBuilderForm({
  interviewId,
  initialDefinition,
  initialStatus = 'published',
  existingSessionCount = 0,
  availableDestinations,
  initialLinkedDestinationIds = [],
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
  const isEditingExisting = Boolean(interviewId);

  function updateDraft(patch: Partial<InterviewBuilderDraft>) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  function handleTitleChange(nextTitle: string) {
    setDraft((prev) => ({
      ...prev,
      title: nextTitle,
      slug: !slugTouched ? slugifyTitle(nextTitle) : prev.slug,
    }));
  }

  function handleSlugChange(nextSlug: string) {
    setSlugTouched(true);
    setDraft((prev) => ({ ...prev, slug: nextSlug }));
  }

  function handleSlugBlur() {
    setDraft((prev) => {
      const trimmed = sanitizeSlugTyping(prev.slug).replace(/-+$/g, '');
      return {
        ...prev,
        slug: trimmed || slugifyTitle(prev.title),
      };
    });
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
      const res = await publishInterviewClient({
        ...(interviewId ? { interviewId } : {}),
        definition: def,
        destinationIds: linkedDestIds,
      });
      setDraft((prev) => ({ ...prev, slug: res.slug }));
      setFeedback({
        kind: 'ok',
        text: res.unchanged
          ? 'Wawancara tersimpan (tidak ada perubahan alur).'
          : `Wawancara berhasil diterbitkan (versi ${res.version}).`,
      });
      if (!interviewId) {
        router.push(PAGE_ROUTES.ADMIN_INTERVIEW(res.interviewId));
      }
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
    setDraft(definitionToBuilderDraft(def));
    setSlugTouched(true);
    setActiveTab('visual');
    setFeedback({
      kind: 'ok',
      text: 'Template JSON dimuat ke Editor Visual. Silakan periksa lalu simpan.',
    });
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
          <InterviewGeneralInfoCard
            draft={draft}
            autoMinutes={autoMinutes}
            isEditingExisting={isEditingExisting}
            isPublished={initialStatus === 'published'}
            originalSlug={initialDefinition?.slug}
            existingSessionCount={existingSessionCount}
            onTitleChange={handleTitleChange}
            onSlugChange={handleSlugChange}
            onSlugBlur={handleSlugBlur}
            onUpdateDraft={updateDraft}
          />

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Pertanyaan Wawancara</CardTitle>
            </CardHeader>
            <CardContent>
              <QuestionListEditor
                questions={draft.questions}
                defaultMaxAnswerSeconds={draft.defaultMaxAnswerSeconds}
                onChange={(nextQuestions) => updateDraft({ questions: nextQuestions })}
              />
            </CardContent>
          </Card>

          <InterviewAdvancedSettingsCard draft={draft} onUpdateDraft={updateDraft} />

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
              {submitting ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SaveIcon data-icon="inline-start" />
              )}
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
