'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeftIcon, ArrowRightIcon } from 'lucide-react';
import { toast } from 'sonner';
import type { InterviewDefinition } from '@/entities/interview';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES } from '@/shared/config';
import { useZodValidationPipeline } from '@/shared/model';
import { Button } from '@/shared/ui/button';
import { ConfirmActionDialog } from '@/shared/ui/confirm-action-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { Tabs, TabsContent } from '@/shared/ui/tabs';
import { publishInterviewClient } from '../api/interview.client';
import {
  builderDraftToDefinition,
  countInterviewBuilderUnsavedChanges,
  createEmptyBuilderDraft,
  definitionToBuilderDraft,
  previewEstimatedMinutes,
  sanitizeSlugTyping,
  slugifyTitle,
  withQuestionActiveState,
  type InterviewBuilderDraft,
} from '../model/builder';
import { interviewBuilderPipeline } from '../model/interview-form-pipeline';
import { InterviewAdvancedSettingsCard } from './InterviewAdvancedSettingsCard';
import { InterviewBuilderSidebarAside } from './InterviewBuilderSidebarAside';
import {
  InterviewDestinationsSection,
  type SelectableWebhookDestination,
} from './InterviewDestinationsSection';
import { useOptionalFlowchartCoordinator } from './InterviewFlowchartCoordinator';
import { InterviewFlowchartDialog } from './InterviewFlowchartDialog';
import { InterviewGeneralInfoCard } from './InterviewGeneralInfoCard';
import {
  InterviewStepperTabs,
  resolveTabForErrorPath,
  type BuilderSectionTab,
} from './InterviewStepperTabs';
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
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);

  const [activeSection, setActiveSection] = useState<BuilderSectionTab>('general');
  const [jsonModalOpen, setJsonModalOpen] = useState(false);
  const [localFlowchartOpen, setLocalFlowchartOpen] = useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pendingDefinition, setPendingDefinition] = useState<InterviewDefinition | null>(null);

  const flowchartCoordinator = useOptionalFlowchartCoordinator();
  const flowchartOpen = flowchartCoordinator ? flowchartCoordinator.open : localFlowchartOpen;
  const setFlowchartOpen = flowchartCoordinator
    ? flowchartCoordinator.setOpen
    : setLocalFlowchartOpen;

  const validation = useZodValidationPipeline(interviewBuilderPipeline, draft);
  const autoMinutes = previewEstimatedMinutes(draft);
  const isEditingExisting = Boolean(interviewId);
  const unsavedChangesCount = countInterviewBuilderUnsavedChanges({
    baselineDraft: savedBaseline.draft,
    currentDraft: draft,
    baselineDestIds: savedBaseline.destIds,
    currentDestIds: linkedDestIds,
  });
  const selectedSet = new Set(selectedQuestionIds);
  const selectedQuestions = draft.questions.filter((q) => selectedSet.has(q.id));
  const selectedActiveCount = selectedQuestions.filter((q) => !q.disabled).length;
  const selectedInactiveCount = selectedQuestions.filter((q) => Boolean(q.disabled)).length;
  const showPublishCard =
    !isEditingExisting || unsavedChangesCount > 0 || selectedQuestions.length > 0;
  const activeQuestionCount = draft.questions.filter((q) => !q.disabled).length;
  const questionsWithAudioCount = draft.questions.filter((q) => q.promptAudioUrl.trim()).length;
  const questionsWithSrtCount = draft.questions.filter(
    (q) => q.promptAudioUrl.trim() && q.promptAudioSrt?.trim(),
  ).length;

  function updateDraft(patch: Partial<InterviewBuilderDraft>) {
    setDraft((prev) => ({ ...prev, ...patch }));
  }

  function handleBulkSetDisabled(disabled: boolean) {
    if (selectedSet.size === 0) return;
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q) =>
        selectedSet.has(q.id) ? withQuestionActiveState(q, !disabled) : q,
      ),
    }));
    setSelectedQuestionIds([]);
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
      setSelectedQuestionIds([]);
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

  function handleDiscardAllChanges() {
    setDraft(savedBaseline.draft);
    setLinkedDestIds(savedBaseline.destIds);
    setSelectedQuestionIds([]);
    setSlugTouched(Boolean(initialDefinition));
    validation.reset();
    setDiscardDialogOpen(false);
    toast.success('Perubahan yang belum disimpan telah dibatalkan.');
  }

  function handleLoadJsonToVisual(def: InterviewDefinition) {
    setDraft(definitionToBuilderDraft(def));
    setSelectedQuestionIds([]);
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
            <InterviewStepperTabs
              activeSection={activeSection}
              questionCount={draft.questions.length}
              unsavedChangesCount={unsavedChangesCount}
            />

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
                selectedIds={selectedQuestionIds}
                onSelectedIdsChange={setSelectedQuestionIds}
                onBulkSetDisabled={handleBulkSetDisabled}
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
                {showPublishCard ? (
                  <span className="text-xs text-muted-foreground">
                    {isEditingExisting
                      ? 'Semua bagian selesai ditinjau. Klik Simpan di panel kanan.'
                      : 'Semua bagian siap. Klik Terbitkan di panel kanan.'}
                  </span>
                ) : null}
              </div>
            </TabsContent>
          </Tabs>
        </div>

        <InterviewBuilderSidebarAside
          showPublishCard={showPublishCard}
          isEditingExisting={isEditingExisting}
          submitting={submitting}
          unsavedChangesCount={unsavedChangesCount}
          questionCount={draft.questions.length}
          activeQuestionCount={activeQuestionCount}
          questionsWithAudioCount={questionsWithAudioCount}
          questionsWithSrtCount={questionsWithSrtCount}
          linkedDestinationsCount={linkedDestIds.length}
          selectedCount={selectedQuestions.length}
          selectedActiveCount={selectedActiveCount}
          selectedInactiveCount={selectedInactiveCount}
          actionsSlot={actionsSlot}
          onOpenJsonModal={() => setJsonModalOpen(true)}
          onDiscardChanges={() => setDiscardDialogOpen(true)}
          onBulkSetDisabled={handleBulkSetDisabled}
          onClearSelection={() => setSelectedQuestionIds([])}
        />
      </form>

      <Dialog open={jsonModalOpen} onOpenChange={setJsonModalOpen}>
        <DialogContent flush className="max-h-[88vh] sm:max-w-3xl">
          <DialogHeader className="border-b border-border/60 px-5 py-4 pr-12">
            <DialogTitle className="text-base">Impor &amp; Patch Massal</DialogTitle>
            <DialogDescription>
              Unggah file .json atau .puml penuh, unduh template, atau ekspor/terapkan patch
              massal per field.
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
        open={discardDialogOpen}
        onOpenChange={setDiscardDialogOpen}
        title="Batalkan semua perubahan?"
        description={`Sebanyak ${unsavedChangesCount} perubahan belum disimpan akan dikembalikan ke kondisi tersimpan terakhir.`}
        confirmLabel="Ya, Batalkan"
        variant="destructive"
        onConfirm={handleDiscardAllChanges}
      />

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
              : `Wawancara "${pendingDefinition.title}" dengan ${pendingDefinition.questions.filter((q) => q.type !== 'end' && !q.disabled).length} pertanyaan aktif akan diterbitkan ke /i/${pendingDefinition.slug}.`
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
      <InterviewFlowchartDialog
        open={flowchartOpen}
        onOpenChange={setFlowchartOpen}
        interviewId={interviewId}
        draft={draft}
        onApplyDraft={(nextDraft) => {
          setDraft(nextDraft);
          validation.clearPathPrefix('questions');
          validation.clearPathPrefix('startId');
        }}
        getError={validation.getError}
        onTouchField={validation.touch}
      />
    </>
  );
}
