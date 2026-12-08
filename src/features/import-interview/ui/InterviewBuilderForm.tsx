'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { BellRingIcon, FileSlidersIcon, SaveIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { InterviewDefinition } from '@/entities/interview';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { formatArchivePlatformLabel } from '@/shared/i18n';
import { useZodValidationPipeline } from '@/shared/model';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import { GroupedList, GroupedListItem, GroupedSection } from '@/shared/ui/grouped-list';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';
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
  type InterviewBuilderDraft,
} from '../model/builder';
import { interviewBuilderPipeline } from '../model/interview-form-pipeline';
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
  actionsSlot?: ReactNode;
}

export function InterviewBuilderForm({
  interviewId,
  initialDefinition,
  existingSessionCount = 0,
  availableDestinations,
  initialLinkedDestinationIds = [],
  actionsSlot,
}: InterviewBuilderFormProps) {
  const router = useRouter();
  const [draft, setDraft] = useState<InterviewBuilderDraft>(() =>
    initialDefinition ? definitionToBuilderDraft(initialDefinition) : createEmptyBuilderDraft(),
  );
  const [slugTouched, setSlugTouched] = useState(Boolean(initialDefinition));
  const [linkedDestIds, setLinkedDestIds] = useState<string[]>(initialLinkedDestinationIds);

  const [activeTab, setActiveTab] = useState<'visual' | 'json'>('visual');
  const [submitting, setSubmitting] = useState(false);
  const [pendingDefinition, setPendingDefinition] = useState<InterviewDefinition | null>(null);

  const validation = useZodValidationPipeline(interviewBuilderPipeline, draft);
  const autoMinutes = previewEstimatedMinutes(draft);
  const isEditingExisting = Boolean(interviewId);
  const questionsWithAudioCount = draft.questions.filter((q) => q.promptAudioUrl.trim()).length;
  const questionsWithSrtCount = draft.questions.filter(
    (q) => q.promptAudioUrl.trim() && q.promptAudioSrt?.trim(),
  ).length;
  const activeTabButtonClass = 'px-3.5 py-1.5 text-xs sm:text-sm';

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
    try {
      const res = await publishInterviewClient({
        ...(interviewId ? { interviewId } : {}),
        definition: def,
        destinationIds: linkedDestIds,
      });
      setDraft((prev) => ({ ...prev, slug: res.slug }));
      setPendingDefinition(null);
      const message = interviewId
        ? 'Perubahan wawancara berhasil disimpan.'
        : 'Wawancara baru berhasil diterbitkan.';
      toast.success(message);
      if (!interviewId) {
        router.push(PAGE_ROUTES.ADMIN_INTERVIEW(res.interviewId));
      }
      router.refresh();
    } catch (error) {
      toast.error(error instanceof ApiHttpError ? error.message : 'Gagal menyimpan wawancara.');
    } finally {
      setSubmitting(false);
    }
  }

  function submitVisual(e: FormEvent) {
    e.preventDefault();
    const res = validation.submit(draft);
    if (!res.ok) {
      toast.error(res.firstError ?? 'Periksa kembali isian formulir.');
      return;
    }

    setPendingDefinition(builderDraftToDefinition(draft));
  }

  function handleLoadJsonToVisual(def: InterviewDefinition) {
    setDraft(definitionToBuilderDraft(def));
    setSlugTouched(true);
    validation.reset();
    setActiveTab('visual');
    toast.success('Template JSON dimuat ke Editor Visual. Silakan periksa lalu simpan.');
  }

  const currentDraftDefinition = builderDraftToDefinition(draft);
  const initialJsonString = JSON.stringify(initialDefinition ?? currentDraftDefinition, null, 2);

  return (
    <>
      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          if (v === 'visual' || v === 'json') {
            setActiveTab(v);
          }
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <TabsList variant="default" className="h-auto rounded-xl border border-border/60 bg-muted/80 p-1">
            <TabsTrigger value="visual" className={activeTabButtonClass}>
              Editor Visual
            </TabsTrigger>
            <TabsTrigger value="json" className={activeTabButtonClass}>
              Impor &amp; Patch JSON
            </TabsTrigger>
          </TabsList>

          {activeTab === 'json' && actionsSlot ? (
            <div className="flex shrink-0 items-center">{actionsSlot}</div>
          ) : null}
        </div>

        <TabsContent value="visual" className="pt-4">
          <form
            id="interview-builder-form"
            onSubmit={submitVisual}
            noValidate
            className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_280px]"
          >
            <div className="flex min-w-0 flex-col gap-8">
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
                getError={validation.getError}
                onTouchField={validation.touch}
              />

              <QuestionListEditor
                interviewId={interviewId}
                locale={draft.locale}
                questions={draft.questions}
                defaultMaxAnswerSeconds={draft.defaultMaxAnswerSeconds}
                onChange={(nextQuestions) => updateDraft({ questions: nextQuestions })}
                getError={validation.getError}
                onTouchField={validation.touch}
                onQuestionRemoved={(idx) => validation.clearPathPrefix(`questions.${idx}`)}
              />

              <InterviewAdvancedSettingsCard
                interviewId={interviewId}
                draft={draft}
                onUpdateDraft={updateDraft}
                getError={validation.getError}
                onTouchField={validation.touch}
              />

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
                        <div className="flex min-w-0 items-center gap-3">
                          <SkeuomorphicShelter size="sm" tone={linkedDestIds.includes(dest.id) ? 'success' : 'neutral'}>
                            <BellRingIcon className="size-4" aria-hidden="true" />
                          </SkeuomorphicShelter>
                          <div className="min-w-0 space-y-0.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-foreground">{dest.name}</span>
                              <Badge variant="squircleNeutral">
                                {formatArchivePlatformLabel(dest.platform)}
                              </Badge>
                              {!dest.isEnabled ? (
                                <Badge variant="squircleAmber">Nonaktif</Badge>
                              ) : null}
                            </div>
                            <p className="truncate font-mono text-xs text-muted-foreground">
                              {dest.maskedTarget}
                            </p>
                          </div>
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
            </div>

            <aside className="space-y-4 lg:sticky lg:top-44">
              <Card size="sm" className="border-border/70">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Terbitkan &amp; Simpan</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3.5">
                  <div className="flex items-center gap-2">
                    <Button
                      type="submit"
                      form="interview-builder-form"
                      className="min-h-10 flex-1"
                      disabled={submitting}
                    >
                      {submitting ? (
                        <Spinner data-icon="inline-start" aria-hidden="true" />
                      ) : (
                        <SaveIcon data-icon="inline-start" aria-hidden="true" />
                      )}
                      {isEditingExisting ? 'Simpan' : 'Terbitkan'}
                    </Button>
                    {actionsSlot}
                  </div>

                  <div className="space-y-2 border-t border-border/60 pt-3 text-xs text-muted-foreground">
                    <div className="flex items-center justify-between gap-2">
                      <span>Total pertanyaan</span>
                      <Badge variant="squircleNeutral">{draft.questions.length}</Badge>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Dengan audio</span>
                      <Badge variant={questionsWithAudioCount > 0 ? 'squircleAmber' : 'squircleNeutral'}>
                        {questionsWithAudioCount} / {draft.questions.length}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Teks SRT aktif</span>
                      <Badge variant={questionsWithSrtCount > 0 ? 'squircleEmerald' : 'squircleNeutral'}>
                        {questionsWithSrtCount} siap
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span>Webhook aktif</span>
                      <Badge variant={linkedDestIds.length > 0 ? 'squircleEmerald' : 'squircleNeutral'}>
                        {linkedDestIds.length} saluran
                      </Badge>
                    </div>
                  </div>

                  <div className="border-t border-border/60 pt-3">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="w-full justify-start gap-2"
                      onClick={() => setActiveTab('json')}
                    >
                      <FileSlidersIcon className="size-4" aria-hidden="true" />
                      Patch &amp; Ekspor Field JSON
                    </Button>
                  </div>
                </CardContent>
              </Card>
            </aside>
          </form>
        </TabsContent>

        <TabsContent value="json" className="pt-4">
          <JsonDropzoneImporter
            initialJson={initialJsonString}
            currentDraft={draft}
            submitting={submitting}
            onLoadToVisual={handleLoadJsonToVisual}
            onApplyPartialPatch={(nextDraft) => {
              setDraft(nextDraft);
              validation.reset();
            }}
            onPublishJson={async (def) => {
              setPendingDefinition(def);
            }}
          />
        </TabsContent>
      </Tabs>

      <ConfirmActionDialog
        open={pendingDefinition !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDefinition(null);
        }}
        title={isEditingExisting ? 'Simpan perubahan?' : 'Terbitkan wawancara?'}
        description={
          pendingDefinition
            ? isEditingExisting
              ? `Perubahan pada "${pendingDefinition.title}" akan langsung berlaku di tautan /i/${pendingDefinition.slug}.`
              : `Wawancara "${pendingDefinition.title}" dengan ${pendingDefinition.questions.filter((q) => q.type !== 'end').length} pertanyaan akan diterbitkan ke /i/${pendingDefinition.slug}.`
            : undefined
        }
        confirmLabel={isEditingExisting ? 'Simpan' : 'Terbitkan'}
        pendingLabel="Menyimpan..."
        pending={submitting}
        onConfirm={async () => {
          if (pendingDefinition) {
            await publishDefinition(pendingDefinition);
          }
        }}
      />
    </>
  );
}
