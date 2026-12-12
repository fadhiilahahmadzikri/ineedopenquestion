'use client';

import { useRef, useState, type FocusEvent, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { InterviewDefinition } from '@/entities/interview';
import { ApiHttpError } from '@/shared/api';
import { PAGE_ROUTES, type InterviewVisibility } from '@/shared/config';
import { useIsCompactBuilder } from '@/shared/lib/hooks';
import { useZodValidationPipeline } from '@/shared/model';
import { cn } from '@/shared/lib/utils';
import { Tabs, TabsContent } from '@/shared/ui/tabs';
import { publishInterviewClient } from '../api/interview.client';
import { isTypingFieldElement, scrollBuilderContainerToTop, summarizeBuilderQuestionMetrics } from '../lib/builder-dom';
import {
  builderDraftToDefinition, createEmptyBuilderDraft, definitionToBuilderDraft,
  previewEstimatedMinutes, sanitizeSlugTyping, slugifyTitle, withQuestionActiveState, type InterviewBuilderDraft,
} from '../model/builder';
import { useBuilderDiffNavigation } from '../model/use-builder-diff-navigation';
import { useBuilderSearch } from '../model/use-builder-search';
import { useSessionEditedQuestions } from '../model/use-session-edited-questions';
import { interviewBuilderPipeline } from '../model/interview-form-pipeline';
import { useBulkQuestionSrt } from '../model/use-bulk-question-srt';
import { BuilderDestinationsProvider } from './BuilderDestinationsContext';
import { InterviewAdvancedSettingsCard } from './InterviewAdvancedSettingsCard';
import { InterviewBuilderDialogs } from './InterviewBuilderDialogs';
import { InterviewBuilderMobileDrawer } from './InterviewBuilderMobileDrawer';
import { InterviewBuilderMobileSnackBar, InterviewDesktopSectionFooter } from './InterviewBuilderMobileSnackBar';
import { InterviewBuilderRightToolbar } from './InterviewBuilderRightToolbar';
import { InterviewBuilderSearchDrawer } from './InterviewBuilderSearchDrawer';
import type { QuestionFilterKind } from '../model/question-filter';
import { InterviewBuilderSidebarAside } from './InterviewBuilderSidebarAside';
import { InterviewDestinationsSection, type SelectableWebhookDestination } from './InterviewDestinationsSection';
import { useOptionalFlowchartCoordinator } from './InterviewFlowchartCoordinator';
import { InterviewGeneralInfoCard } from './InterviewGeneralInfoCard';
import { InterviewStepperTabs, resolveTabForErrorPath, type BuilderSectionTab } from './InterviewStepperTabs';
import { QuestionListEditor } from './QuestionListEditor';

interface InterviewEditLifecycleMeta {
  status: 'draft' | 'published' | 'archived';
  visibility: InterviewVisibility;
  activeShareCount: number;
  sessionCount: number;
}

interface InterviewBuilderFormProps {
  interviewId?: string;
  initialDefinition?: InterviewDefinition | null;
  existingSessionCount?: number;
  availableDestinations: SelectableWebhookDestination[];
  initialLinkedDestinationIds?: string[];
  editLifecycleMeta?: InterviewEditLifecycleMeta;
  actionsSlot?: ReactNode;
  sidebarTopSlot?: ReactNode;
  stepperStickyTopClassName?: string;
}

export function InterviewBuilderForm({
  interviewId,
  initialDefinition,
  existingSessionCount = 0,
  availableDestinations,
  initialLinkedDestinationIds = [],
  editLifecycleMeta,
  actionsSlot,
  sidebarTopSlot,
  stepperStickyTopClassName,
}: InterviewBuilderFormProps) {
  const router = useRouter();
  const [savedBaseline, setSavedBaseline] = useState(() => ({
    draft: initialDefinition ? definitionToBuilderDraft(initialDefinition) : createEmptyBuilderDraft(),
    destIds: initialLinkedDestinationIds,
  }));
  const [draft, setDraft] = useState<InterviewBuilderDraft>(() => savedBaseline.draft);
  const { sessionBaselineQuestions, sessionBaselinePositions, sessionEditedIds } =
    useSessionEditedQuestions(draft);
  const [slugTouched, setSlugTouched] = useState(Boolean(initialDefinition));
  const [linkedDestIds, setLinkedDestIds] = useState<string[]>(() => savedBaseline.destIds);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>([]);
  const [questionTypeFilter, setQuestionTypeFilter] = useState<QuestionFilterKind>('all');
  const [questionSelectionMode, setQuestionSelectionMode] = useState(false);

  const [activeSection, setActiveSection] = useState<BuilderSectionTab>('general');
  const [localJsonModalOpen, setLocalJsonModalOpen] = useState(false);
  const [localFlowchartOpen, setLocalFlowchartOpen] = useState(false);
  const [discardDialogOpen, setDiscardDialogOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [pendingDefinition, setPendingDefinition] = useState<InterviewDefinition | null>(null);
  const pendingDrawerRevealRef = useRef(false);
  const revealQuestionHandlerRef = useRef<((questionId: string) => void) | null>(null);

  const isCompactBuilder = useIsCompactBuilder();
  const flowchartCoordinator = useOptionalFlowchartCoordinator();
  const flowchartOpen = flowchartCoordinator?.open ?? localFlowchartOpen;
  const setFlowchartOpen = flowchartCoordinator?.setOpen ?? setLocalFlowchartOpen;
  const jsonModalOpen = flowchartCoordinator?.importOpen ?? localJsonModalOpen;
  const setJsonModalOpen = flowchartCoordinator?.setImportOpen ?? setLocalJsonModalOpen;

  const validation = useZodValidationPipeline(interviewBuilderPipeline, draft);
  const autoMinutes = previewEstimatedMinutes(draft);
  const isEditingExisting = Boolean(interviewId);
  const builderSearch = useBuilderSearch({
    draft,
    availableDestinations,
    linkedDestIds,
    autoMinutes,
    isCompactBuilder,
    onSwitchTab: setActiveSection,
    onRevealQuestion: (questionId) => revealQuestionHandlerRef.current?.(questionId),
  });
  const diffNavigation = useBuilderDiffNavigation({
    baselineDraft: savedBaseline.draft,
    currentDraft: draft,
    baselineDestIds: savedBaseline.destIds,
    currentDestIds: linkedDestIds,
    availableDestinations,
    isCompactBuilder,
    onSwitchTab: setActiveSection,
    onCloseMobileDrawer: () => setMobileDrawerOpen(false),
    onOpenFlowchart: () => setFlowchartOpen(true),
    onJumpToAnchor: builderSearch.jumpToAnchor,
  });
  const { unsavedChangesReport, unsavedChangesCount, modalJumpTarget, clearModalJumpTarget, jumpToDiffTarget } = diffNavigation;
  const {
    selectedSet, selectedQuestions, selectedActiveCount, selectedInactiveCount,
    activeQuestionCount, questionsWithAudioCount, questionsWithSrtCount,
  } = summarizeBuilderQuestionMetrics(draft.questions, selectedQuestionIds);
  const bulkSrt = useBulkQuestionSrt({
    interviewId,
    locale: draft.locale,
    questions: draft.questions,
    onQuestionsChange: (nextQuestions) => updateDraft({ questions: nextQuestions }),
  });
  const showPublishCard =
    !isEditingExisting || unsavedChangesCount > 0 || selectedQuestions.length > 0;

  const notifyCompactDrawerOnChange = (immediate = false) => {
    if (!isCompactBuilder) return;
    if (immediate || (typeof document !== 'undefined' && !isTypingFieldElement(document.activeElement))) {
      pendingDrawerRevealRef.current = false;
      setMobileDrawerOpen(true);
      return;
    }
    pendingDrawerRevealRef.current = true;
  };
  const handleFormBlurCapture = (e: FocusEvent<HTMLFormElement>) => {
    if (!isCompactBuilder || !pendingDrawerRevealRef.current || isTypingFieldElement(e.relatedTarget)) {
      return;
    }
    pendingDrawerRevealRef.current = false;
    setMobileDrawerOpen(true);
  };
  const updateDraft = (patch: Partial<InterviewBuilderDraft>) => {
    setDraft((prev) => ({ ...prev, ...patch }));
    notifyCompactDrawerOnChange(false);
  };
  const clearQuestionSelection = () => {
    setSelectedQuestionIds([]);
    setQuestionSelectionMode(false);
  };
  const handleBulkSetDisabled = (disabled: boolean) => {
    if (selectedSet.size === 0) return;
    setDraft((prev) => ({
      ...prev,
      questions: prev.questions.map((q) => (selectedSet.has(q.id) ? withQuestionActiveState(q, !disabled) : q)),
    }));
    clearQuestionSelection();
    notifyCompactDrawerOnChange(true);
  };

  const handleTitleChange = (nextTitle: string) => {
    setDraft((prev) => ({
      ...prev,
      title: nextTitle,
      slug: !slugTouched ? slugifyTitle(nextTitle) : prev.slug,
    }));
    notifyCompactDrawerOnChange(false);
  };
  const handleSlugChange = (nextSlug: string) => {
    setSlugTouched(true);
    setDraft((prev) => ({ ...prev, slug: nextSlug }));
    notifyCompactDrawerOnChange(false);
  };
  const handleSlugBlur = () => {
    setDraft((prev) => {
      const trimmed = sanitizeSlugTyping(prev.slug).replace(/-+$/g, '');
      return { ...prev, slug: trimmed || slugifyTitle(prev.title) };
    });
  };
  const switchSection = (next: BuilderSectionTab) => {
    setActiveSection(next);
    scrollBuilderContainerToTop();
  };
  const toggleLinkedDestination = (id: string, checked: boolean) => {
    setLinkedDestIds((prev) => (checked ? [...new Set([...prev, id])] : prev.filter((item) => item !== id)));
    notifyCompactDrawerOnChange(true);
  };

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
      pendingDrawerRevealRef.current = false;
      setMobileDrawerOpen(false);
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
    clearQuestionSelection();
    setSlugTouched(Boolean(initialDefinition));
    validation.reset();
    setDiscardDialogOpen(false);
    pendingDrawerRevealRef.current = false;
    setMobileDrawerOpen(false);
    toast.success('Perubahan yang belum disimpan telah dibatalkan.');
  }

  function handleLoadJsonToVisual(def: InterviewDefinition) {
    setDraft(definitionToBuilderDraft(def));
    clearQuestionSelection();
    setQuestionTypeFilter('all');
    setSlugTouched(true);
    validation.reset();
    setJsonModalOpen(false);
    setActiveSection('questions');
    toast.success('Template JSON dimuat ke draf wawancara. Silakan periksa lalu simpan.');
    notifyCompactDrawerOnChange(true);
  }

  const publishControlsProps = {
    showPublishCard, isEditingExisting, submitting, unsavedChangesCount, unsavedChangesReport, actionsSlot,
    questionCount: draft.questions.length, activeQuestionCount, questionsWithAudioCount, questionsWithSrtCount,
    linkedDestinationsCount: linkedDestIds.length, selectedCount: selectedQuestions.length,
    selectedActiveCount, selectedInactiveCount,
    onDiscardChanges: () => setDiscardDialogOpen(true),
    onJumpToDiffTarget: jumpToDiffTarget,
    onBulkSetDisabled: handleBulkSetDisabled,
    onClearSelection: clearQuestionSelection,
  };

  return (
    <BuilderDestinationsProvider destinations={availableDestinations}>
      <form
        id="interview-builder-form"
        onSubmit={submitVisual}
        onBlurCapture={handleFormBlurCapture}
        noValidate
        className="grid grid-cols-1 items-start gap-6 pb-36 lg:grid-cols-[minmax(0,1fr)_296px] lg:pb-0"
      >
        <div className="min-w-0">
          <Tabs
            value={activeSection}
            onValueChange={(v) => {
              if (v === 'general' || v === 'questions' || v === 'advanced' || v === 'destinations') {
                setActiveSection(v);
              }
            }}
          >
            <InterviewStepperTabs
              activeSection={activeSection}
              questionCount={draft.questions.length}
              stickyTopClassName={stepperStickyTopClassName}
            />

            <TabsContent value="general" className="relative z-0 space-y-4">
              <InterviewGeneralInfoCard
                draft={draft}
                autoMinutes={autoMinutes}
                isEditingExisting={isEditingExisting}
                originalSlug={initialDefinition?.slug}
                existingSessionCount={existingSessionCount}
                highlightedAnchorId={builderSearch.highlightedAnchorId}
                onTitleChange={handleTitleChange}
                onSlugChange={handleSlugChange}
                onSlugBlur={handleSlugBlur}
                onUpdateDraft={updateDraft}
                getError={validation.getError}
                onTouchField={validation.touch}
              />
              <InterviewDesktopSectionFooter activeSection="general" onSelectSection={switchSection} />
            </TabsContent>

            <TabsContent value="questions" className="relative z-0 space-y-4">
              <QuestionListEditor
                interviewId={interviewId}
                draftContext={draft}
                locale={draft.locale}
                skepticismMode={draft.skepticismMode}
                questions={draft.questions}
                defaultMaxAnswerSeconds={draft.defaultMaxAnswerSeconds}
                selectedIds={selectedQuestionIds}
                typeFilter={questionTypeFilter}
                onTypeFilterChange={setQuestionTypeFilter}
                selectionMode={questionSelectionMode}
                onSelectionModeChange={setQuestionSelectionMode}
                hideInlineToolbar={!isCompactBuilder}
                sessionEditedIds={sessionEditedIds}
                highlightedAnchorId={builderSearch.highlightedAnchorId}
                revealQuestionHandlerRef={revealQuestionHandlerRef}
                modalJumpTarget={modalJumpTarget}
                onClearModalJumpTarget={clearModalJumpTarget}
                bulkRunning={bulkSrt.bulkRunning}
                bulkStatusById={bulkSrt.bulkStatusById}
                onSelectedIdsChange={(nextIds) => {
                  const added = nextIds.length > 0 && selectedQuestionIds.length === 0;
                  setSelectedQuestionIds(nextIds);
                  if (added) notifyCompactDrawerOnChange(true);
                }}
                onBulkSetDisabled={handleBulkSetDisabled}
                onChange={(nextQuestions) => updateDraft({ questions: nextQuestions })}
                getError={validation.getError}
                onTouchField={validation.touch}
                onQuestionRemoved={(idx) => validation.clearPathPrefix(`questions.${idx}`)}
              />
              <InterviewDesktopSectionFooter activeSection="questions" onSelectSection={switchSection} />
            </TabsContent>

            <TabsContent value="advanced" className="relative z-0 space-y-4">
              <InterviewAdvancedSettingsCard
                interviewId={interviewId}
                draft={draft}
                highlightedAnchorId={builderSearch.highlightedAnchorId}
                onUpdateDraft={updateDraft}
                getError={validation.getError}
                onTouchField={validation.touch}
              />
              <InterviewDesktopSectionFooter activeSection="advanced" onSelectSection={switchSection} />
            </TabsContent>

            <TabsContent value="destinations" className="relative z-0 space-y-4">
              <InterviewDestinationsSection
                availableDestinations={availableDestinations}
                linkedDestinationIds={linkedDestIds}
                highlightedAnchorId={builderSearch.highlightedAnchorId}
                onToggleDestination={toggleLinkedDestination}
              />
              <InterviewDesktopSectionFooter
                activeSection="destinations"
                onSelectSection={switchSection}
                trailingHint={
                  showPublishCard
                    ? isEditingExisting
                      ? 'Semua bagian selesai ditinjau. Tekan Simpan untuk menerapkan.'
                      : 'Semua bagian siap. Tekan Terbitkan untuk memublikasikan.'
                    : undefined
                }
              />
            </TabsContent>
          </Tabs>
        </div>

        {!isCompactBuilder ? (
          <div
            data-slot="builder-sticky-sidebar"
            className={cn(
              'hidden lg:sticky lg:z-20 lg:flex lg:flex-col',
              stepperStickyTopClassName === 'top-0' ? 'lg:max-h-dvh' : 'lg:max-h-[calc(100dvh-4.25rem)]',
              stepperStickyTopClassName ?? 'top-14',
            )}
          >
            <InterviewBuilderRightToolbar
              searchOpen={builderSearch.open}
              onToggleSearch={builderSearch.toggleSearch}
              showQuestionControls={activeSection === 'questions'}
              questionTypeFilter={questionTypeFilter}
              hasQuestions={draft.questions.length > 0}
              bulkRunning={bulkSrt.bulkRunning}
              questionSelectionMode={questionSelectionMode || selectedQuestionIds.length > 0}
              onQuestionFilterChange={setQuestionTypeFilter}
              onStartQuestionSelection={() => setQuestionSelectionMode(true)}
              sidebarTopSlot={sidebarTopSlot}
            />
            <InterviewBuilderSidebarAside
              onOpenJsonModal={() => setJsonModalOpen(true)}
              onOpenFlowchart={() => setFlowchartOpen(true)}
              audioCount={bulkSrt.audioCount}
              missingSrtCount={bulkSrt.missingSrtCount}
              bulkSrtRunning={bulkSrt.bulkRunning}
              bulkSrtProgress={bulkSrt.bulkProgress}
              bulkSrtSummary={bulkSrt.bulkSummary}
              onRunBulkSrt={() => void bulkSrt.runBulkSrt()}
              onCancelBulkSrt={bulkSrt.cancelBulkSrt}
              {...publishControlsProps}
            />
          </div>
        ) : (
          <>
            {sidebarTopSlot}
            <InterviewBuilderMobileDrawer
              open={mobileDrawerOpen}
              onOpenChange={setMobileDrawerOpen}
              showCollapsedDock={isEditingExisting}
              hasBottomSnackBar
              {...publishControlsProps}
            />
            <InterviewBuilderMobileSnackBar
              activeSection={activeSection}
              onSelectSection={switchSection}
              isEditingExisting={isEditingExisting}
              submitting={submitting}
              unsavedChangesCount={unsavedChangesCount}
              selectedCount={selectedQuestions.length}
              onOpenImport={() => setJsonModalOpen(true)}
              onOpenSearch={builderSearch.toggleSearch}
              onOpenShare={flowchartCoordinator ? flowchartCoordinator.openShare : undefined}
              onOpenPublishDrawer={showPublishCard ? () => setMobileDrawerOpen(true) : undefined}
              interviewId={interviewId}
              interviewSlug={draft.slug || initialDefinition?.slug || 'wawancara'}
              interviewTitle={draft.title || initialDefinition?.title}
              editLifecycleMeta={editLifecycleMeta}
            />
          </>
        )}
      </form>

      <InterviewBuilderDialogs
        interviewId={interviewId}
        draft={draft}
        sessionBaselineQuestions={sessionBaselineQuestions}
        sessionBaselinePositions={sessionBaselinePositions}
        isEditingExisting={isEditingExisting}
        submitting={submitting}
        unsavedChangesCount={unsavedChangesCount}
        jsonModalOpen={jsonModalOpen}
        onJsonModalOpenChange={setJsonModalOpen}
        discardDialogOpen={discardDialogOpen}
        onDiscardDialogOpenChange={setDiscardDialogOpen}
        pendingDefinition={pendingDefinition}
        onClearPendingDefinition={() => setPendingDefinition(null)}
        flowchartOpen={flowchartOpen}
        onFlowchartOpenChange={setFlowchartOpen}
        onLoadJsonToVisual={handleLoadJsonToVisual}
        onApplyPartialPatch={(nextDraft) => {
          setDraft(nextDraft); validation.reset(); setJsonModalOpen(false); notifyCompactDrawerOnChange(true);
        }}
        onPublishDefinition={publishDefinition}
        onConfirmDiscardChanges={handleDiscardAllChanges}
        onApplyFlowchartDraft={(nextDraft) => {
          setDraft(nextDraft); validation.clearPathPrefix('questions'); validation.clearPathPrefix('startId'); notifyCompactDrawerOnChange(true);
        }}
        getError={validation.getError}
        onTouchField={validation.touch}
      />

      <InterviewBuilderSearchDrawer
        search={builderSearch}
        hotkeyEnabled={!flowchartOpen && !jsonModalOpen && !discardDialogOpen && !pendingDefinition}
      />
    </BuilderDestinationsProvider>
  );
}
