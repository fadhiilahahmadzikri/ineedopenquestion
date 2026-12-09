'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeftIcon, ArrowRightIcon, FileSlidersIcon, SaveIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { InterviewDefinition } from '@/entities/interview';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { useZodValidationPipeline } from '@/shared/model';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card, CardTitle } from '@/shared/ui/card';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Spinner } from '@/shared/ui/spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { UnsavedChangesIndicator } from '@/shared/ui/unsaved-changes-indicator';
import { publishInterviewClient } from '../api/interview.client';
import {
  builderDraftToDefinition,
  countInterviewBuilderUnsavedChanges,
  createEmptyBuilderDraft,
  definitionToBuilderDraft,
  previewEstimatedMinutes,
  sanitizeSlugTyping,
  slugifyTitle,
  type InterviewBuilderDraft,
} from '../model/builder';
import { interviewBuilderPipeline } from '../model/interview-form-pipeline';
import { InterviewAdvancedSettingsCard } from './InterviewAdvancedSettingsCard';
import {
  InterviewDestinationsSection,
  type SelectableWebhookDestination,
} from './InterviewDestinationsSection';
import { InterviewGeneralInfoCard } from './InterviewGeneralInfoCard';
import { JsonDropzoneImporter } from './JsonDropzoneImporter';
import { QuestionListEditor } from './QuestionListEditor';

interface InterviewBuilderFormProps {
  interviewId?: string;
  initialDefinition?: InterviewDefinition | null;
  existingSessionCount?: number;
  availableDestinations: SelectableWebhookDestination[];
  initialLinkedDestinationIds?: string[];
  actionsSlot?: ReactNode;
}

type BuilderSectionTab = 'general' | 'questions' | 'advanced' | 'destinations';

function resolveTabForErrorPath(path: string): BuilderSectionTab {
  if (path.startsWith('questions')) return 'questions';
  if (
    path.startsWith('defaultMaxAnswerSeconds') ||
    path.startsWith('retentionDays') ||
    path.startsWith('consent') ||
    path.startsWith('end')
  ) {
    return 'advanced';
  }
  return 'general';
}

function StepperDiamondConnector({ active }: { active?: boolean }) {
  return (
    <div
      aria-hidden="true"
      className="flex shrink-0 items-center px-0.5 sm:min-w-4 sm:flex-1 sm:px-0.5"
    >
      <svg
        width="14"
        height="14"
        viewBox="0 0 16 16"
        fill="none"
        className={active ? 'shrink-0 text-primary' : 'shrink-0 text-border'}
      >
        <path
          d="M8 2L14 8L8 14L2 8L8 2Z"
          stroke="currentColor"
          strokeWidth="1.25"
          className="fill-background"
        />
        <path
          d="M8 5L11 8L8 11L5 8L8 5Z"
          stroke="currentColor"
          strokeWidth="1.1"
        />
      </svg>
      <span
        className={active ? 'h-[1.5px] min-w-2 flex-1 bg-primary/65' : 'h-[1.5px] min-w-2 flex-1 bg-border/80'}
      />
    </div>
  );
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
  const [savedBaseline, setSavedBaseline] = useState<{
    draft: InterviewBuilderDraft;
    destIds: string[];
  }>(() => ({
    draft: initialDefinition ? definitionToBuilderDraft(initialDefinition) : createEmptyBuilderDraft(),
    destIds: initialLinkedDestinationIds,
  }));
  const [draft, setDraft] = useState<InterviewBuilderDraft>(() => savedBaseline.draft);
  const [slugTouched, setSlugTouched] = useState(Boolean(initialDefinition));
  const [linkedDestIds, setLinkedDestIds] = useState<string[]>(() => savedBaseline.destIds);

  const [activeSection, setActiveSection] = useState<BuilderSectionTab>('general');
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pendingDefinition, setPendingDefinition] = useState<InterviewDefinition | null>(null);

  const validation = useZodValidationPipeline(interviewBuilderPipeline, draft);
  const autoMinutes = previewEstimatedMinutes(draft);
  const isEditingExisting = Boolean(interviewId);
  const unsavedChangesCount = countInterviewBuilderUnsavedChanges({
    baselineDraft: savedBaseline.draft,
    currentDraft: draft,
    baselineDestIds: savedBaseline.destIds,
    currentDestIds: linkedDestIds,
  });
  const questionsWithAudioCount = draft.questions.filter((q) => q.promptAudioUrl.trim()).length;
  const questionsWithSrtCount = draft.questions.filter(
    (q) => q.promptAudioUrl.trim() && q.promptAudioSrt?.trim(),
  ).length;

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

  function switchSection(next: BuilderSectionTab) {
    setActiveSection(next);
    if (typeof document !== 'undefined') {
      const scroller = document.querySelector('[data-slot="page-scroller"]');
      if (scroller && typeof scroller.scrollTo === 'function') {
        scroller.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    }
    if (typeof window !== 'undefined' && typeof window.scrollTo === 'function') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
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
      const syncedDraft = { ...draft, slug: res.slug };
      setDraft(syncedDraft);
      setSavedBaseline({ draft: syncedDraft, destIds: linkedDestIds });
      setPendingDefinition(null);
      setJsonModalOpen(false);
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
      const firstPath = Object.keys(res.errors)[0] ?? '';
      setActiveSection(resolveTabForErrorPath(firstPath));
      toast.error(res.firstError ?? 'Periksa kembali isian formulir.');
      return;
    }

    setPendingDefinition(builderDraftToDefinition(draft));
  }

  function handleLoadJsonToVisual(def: InterviewDefinition) {
    setDraft(definitionToBuilderDraft(def));
    setSlugTouched(true);
    validation.reset();
    setJsonModalOpen(false);
    setActiveSection('questions');
    toast.success('Template JSON dimuat ke draf wawancara. Silakan periksa lalu simpan.');
  }

  const currentDraftDefinition = builderDraftToDefinition(draft);
  const initialJsonString = JSON.stringify(initialDefinition ?? currentDraftDefinition, null, 2);

  return (
    <>
      <form
        id="interview-builder-form"
        onSubmit={submitVisual}
        noValidate
        className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1fr)_296px]"
      >
        <div className="min-w-0">
          <Tabs
            value={activeSection}
            onValueChange={(v) => {
              if (
                v === 'general' ||
                v === 'questions' ||
                v === 'advanced' ||
                v === 'destinations'
              ) {
                setActiveSection(v);
              }
            }}
          >
            <div className="sticky top-14 z-20 -mx-4 bg-background px-4 py-2.5 before:pointer-events-none before:absolute before:inset-x-0 before:-top-2 before:h-2 before:bg-background md:-mx-6 md:px-6 lg:mx-0 lg:px-0">
              <div className="flex flex-col gap-2">
                <TabsList
                  variant="stepper"
                  className="flex h-auto w-full flex-wrap items-center justify-start gap-y-2 bg-transparent p-0 ring-0"
                >
                  <TabsTrigger
                    value="general"
                    className="h-9 flex-initial shrink-0 rounded-xl border-0 bg-surface-tray px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground data-active:bg-card data-active:text-foreground data-active:shadow-[var(--shadow-clerk-card)]"
                  >
                    Informasi Umum
                  </TabsTrigger>
                  <StepperDiamondConnector
                    active={activeSection === 'questions' || activeSection === 'advanced' || activeSection === 'destinations'}
                  />
                  <TabsTrigger
                    value="questions"
                    className="h-9 flex-initial shrink-0 rounded-xl border-0 bg-surface-tray px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground data-active:bg-card data-active:text-foreground data-active:shadow-[var(--shadow-clerk-card)]"
                  >
                    Daftar Pertanyaan ({draft.questions.length})
                  </TabsTrigger>
                  <StepperDiamondConnector
                    active={activeSection === 'advanced' || activeSection === 'destinations'}
                  />
                  <TabsTrigger
                    value="advanced"
                    className="h-9 flex-initial shrink-0 rounded-xl border-0 bg-surface-tray px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground data-active:bg-card data-active:text-foreground data-active:shadow-[var(--shadow-clerk-card)]"
                  >
                    Pengaturan Lanjutan
                  </TabsTrigger>
                  <StepperDiamondConnector active={activeSection === 'destinations'} />
                  <TabsTrigger
                    value="destinations"
                    className="h-9 flex-initial shrink-0 rounded-xl border-0 bg-surface-tray px-3 py-2 text-xs font-medium text-muted-foreground hover:bg-muted/70 hover:text-foreground data-active:bg-card data-active:text-foreground data-active:shadow-[var(--shadow-clerk-card)]"
                  >
                    Tujuan Pengiriman Audio
                  </TabsTrigger>
                </TabsList>
                {unsavedChangesCount > 0 ? (
                  <div className="flex justify-end lg:hidden">
                    <UnsavedChangesIndicator count={unsavedChangesCount} />
                  </div>
                ) : null}
              </div>
            </div>

            <TabsContent value="general" className="relative z-0 space-y-4 pt-2">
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
              <div className="flex items-center justify-end border-t border-border/60 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => switchSection('questions')}
                >
                  Lanjut ke Daftar Pertanyaan
                  <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="questions" className="relative z-0 space-y-4 pt-2">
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
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => switchSection('general')}
                >
                  <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
                  Kembali ke Informasi Umum
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => switchSection('advanced')}
                >
                  Lanjut ke Pengaturan Lanjutan
                  <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="advanced" className="relative z-0 space-y-4 pt-2">
              <InterviewAdvancedSettingsCard
                interviewId={interviewId}
                draft={draft}
                onUpdateDraft={updateDraft}
                getError={validation.getError}
                onTouchField={validation.touch}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => switchSection('questions')}
                >
                  <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
                  Kembali ke Daftar Pertanyaan
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => switchSection('destinations')}
                >
                  Lanjut ke Tujuan Pengiriman Audio
                  <ArrowRightIcon data-icon="inline-end" aria-hidden="true" />
                </Button>
              </div>
            </TabsContent>

            <TabsContent value="destinations" className="relative z-0 space-y-4 pt-2">
              <InterviewDestinationsSection
                availableDestinations={availableDestinations}
                linkedDestinationIds={linkedDestIds}
                onToggleDestination={toggleLinkedDestination}
              />
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => switchSection('advanced')}
                >
                  <ArrowLeftIcon data-icon="inline-start" aria-hidden="true" />
                  Kembali ke Pengaturan Lanjutan
                </Button>
                <span className="text-xs text-muted-foreground">
                  {isEditingExisting
                    ? 'Semua bagian selesai ditinjau. Klik Simpan di panel kanan.'
                    : 'Semua bagian siap. Klik Terbitkan di panel kanan.'}
                </span>
              </div>
            </TabsContent>
          </Tabs>
        </div>

        <aside className="relative z-10 space-y-4 lg:sticky lg:top-[72px]">
          <Card variant="tray" size="sm">
            <div className="px-3.5 pt-2.5 pb-2">
              <CardTitle className="text-sm font-semibold">Impor &amp; Patch JSON</CardTitle>
            </div>
            <div className="space-y-2.5 rounded-xl bg-card p-3.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
              <p className="text-xs leading-relaxed text-muted-foreground">
                Unggah skema JSON lengkap, unduh template terpisah, atau patch field per ID.
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full justify-start gap-2"
                onClick={() => setJsonModalOpen(true)}
              >
                <FileSlidersIcon className="size-4" aria-hidden="true" />
                Impor &amp; Patch JSON
              </Button>
            </div>
          </Card>

          <Card variant="tray" size="sm">
            <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 pt-2.5 pb-2">
              <CardTitle className="text-sm font-semibold">Terbitkan &amp; Simpan</CardTitle>
              <UnsavedChangesIndicator count={unsavedChangesCount} />
            </div>
            <div className="space-y-3.5 rounded-xl bg-card p-3.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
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
            </div>
          </Card>
        </aside>
      </form>

      <Dialog open={jsonModalOpen} onOpenChange={setJsonModalOpen}>
        <DialogContent flush className="max-h-[88vh] sm:max-w-3xl">
          <DialogHeader className="border-b border-border/60 px-5 py-4 pr-12">
            <DialogTitle className="text-base">Impor &amp; Patch JSON</DialogTitle>
            <DialogDescription>
              Unggah file .json penuh, unduh template split, atau ekspor/terapkan patch parsial per
              field.
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-y-auto px-5 py-4">
            <JsonDropzoneImporter
              embedded
              initialJson={initialJsonString}
              currentDraft={draft}
              submitting={submitting}
              onLoadToVisual={handleLoadJsonToVisual}
              onApplyPartialPatch={(nextDraft) => {
                setDraft(nextDraft);
                validation.reset();
                setJsonModalOpen(false);
              }}
              onPublishJson={async (def) => {
                setPendingDefinition(def);
              }}
            />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setJsonModalOpen(false)}>
              Tutup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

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
