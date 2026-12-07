'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { SaveIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { InterviewDefinition } from '@/entities/interview';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { formatArchivePlatformLabel } from '@/shared/i18n';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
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
  platform: 'discord_webhook' | 'telegram_bot' | 'generic_webhook' | 'google_drive';
  maskedTarget: string;
  isEnabled: boolean;
}

interface InterviewBuilderFormProps {
  interviewId?: string;
  initialDefinition?: InterviewDefinition | null;
  existingSessionCount?: number;
  availableDestinations: SelectableWebhookDestination[];
  initialLinkedDestinationIds?: string[];
}

export function InterviewBuilderForm({
  interviewId,
  initialDefinition,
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
      const message = interviewId
        ? 'Perubahan wawancara berhasil disimpan.'
        : 'Wawancara baru berhasil diterbitkan.';
      toast.success(message);
      setFeedback({
        kind: 'ok',
        text: message,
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
      <TabsList variant="line">
        <TabsTrigger value="visual">Editor Visual</TabsTrigger>
        <TabsTrigger value="json">Impor JSON</TabsTrigger>
      </TabsList>

      {feedback ? (
        <Alert variant={feedback.kind === 'err' ? 'destructive' : 'default'} className="mt-4">
          <AlertDescription>{feedback.text}</AlertDescription>
        </Alert>
      ) : null}

      <TabsContent value="visual" className="pt-5">
        <form onSubmit={submitVisual} className="flex flex-col gap-8">
          <InterviewGeneralInfoCard
            draft={draft}
            autoMinutes={autoMinutes}
            isEditingExisting={isEditingExisting}
            originalSlug={initialDefinition?.slug}
            existingSessionCount={existingSessionCount}
            onTitleChange={handleTitleChange}
            onSlugChange={handleSlugChange}
            onSlugBlur={handleSlugBlur}
            onUpdateDraft={updateDraft}
          />

          <QuestionListEditor
            questions={draft.questions}
            defaultMaxAnswerSeconds={draft.defaultMaxAnswerSeconds}
            onChange={(nextQuestions) => updateDraft({ questions: nextQuestions })}
          />

          <InterviewAdvancedSettingsCard draft={draft} onUpdateDraft={updateDraft} />

          <GroupedSection
            title="Tujuan Pengiriman Audio"
            description="Pilih Discord Webhook atau Bot Telegram untuk menerima arsip rekaman dari wawancara ini."
          >
            {availableDestinations.length === 0 ? (
              <GroupedList>
                <GroupedListItem>
                  <p className="text-sm text-muted-foreground">
                    Belum ada webhook atau Bot Telegram yang ditambahkan. Anda bisa menambahkannya
                    nanti di menu Integrasi Webhook.
                  </p>
                </GroupedListItem>
              </GroupedList>
            ) : (
              <GroupedList>
                {availableDestinations.map((dest) => (
                  <GroupedListItem
                    key={dest.id}
                    interactive
                    className="flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-foreground">{dest.name}</span>
                        <span className="text-xs text-muted-foreground">
                          · {formatArchivePlatformLabel(dest.platform)}
                          {!dest.isEnabled ? ' (Nonaktif)' : ''}
                        </span>
                      </div>
                      <p className="truncate font-mono text-xs text-muted-foreground">
                        {dest.maskedTarget}
                      </p>
                    </div>
                    <Switch
                      checked={linkedDestIds.includes(dest.id)}
                      aria-label={`Hubungkan ke ${dest.name}`}
                      onCheckedChange={(checked) => toggleLinkedDestination(dest.id, checked)}
                    />
                  </GroupedListItem>
                ))}
              </GroupedList>
            )}
          </GroupedSection>

          <div className="flex justify-end border-t border-border/50 pt-5">
            <Button type="submit" size="lg" disabled={submitting}>
              {submitting ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SaveIcon data-icon="inline-start" />
              )}
              {initialDefinition ? 'Simpan Perubahan' : 'Terbitkan Wawancara'}
            </Button>
          </div>
        </form>
      </TabsContent>

      <TabsContent value="json" className="pt-5">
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
