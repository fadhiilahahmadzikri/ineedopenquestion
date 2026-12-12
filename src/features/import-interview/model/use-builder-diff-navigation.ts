'use client';

import { useCallback, useMemo, useRef, useState } from 'react';
import type { InterviewBuilderDraft } from './builder';
import {
  buildBuilderUnsavedChangesReport,
  type BuilderDiffJumpTarget,
  type QuestionModalFieldKey,
} from './builder-unsaved-diff';
import type { SelectableWebhookDestination } from '../ui/InterviewDestinationsSection';
import type { BuilderSectionTab } from '../ui/InterviewStepperTabs';

export interface QuestionModalJumpTarget {
  questionId: string;
  fieldKey: QuestionModalFieldKey;
  nonce: number;
}

interface UseBuilderDiffNavigationOptions {
  baselineDraft: InterviewBuilderDraft;
  currentDraft: InterviewBuilderDraft;
  baselineDestIds: readonly string[];
  currentDestIds: readonly string[];
  availableDestinations: readonly SelectableWebhookDestination[];
  isCompactBuilder: boolean;
  onSwitchTab: (tab: BuilderSectionTab) => void;
  onCloseMobileDrawer: () => void;
  onOpenFlowchart: () => void;
  onJumpToAnchor: (tab: BuilderSectionTab, anchorId: string, questionId?: string) => void;
}

/**
 * Coordinates the single-source-of-truth unsaved changes report and handles
 * cross-tab / modal jump navigation when clicking items in the nested diff accordion.
 */
export function useBuilderDiffNavigation({
  baselineDraft,
  currentDraft,
  baselineDestIds,
  currentDestIds,
  availableDestinations,
  isCompactBuilder,
  onSwitchTab,
  onCloseMobileDrawer,
  onOpenFlowchart,
  onJumpToAnchor,
}: UseBuilderDiffNavigationOptions) {
  const modalNonceRef = useRef(0);
  const [modalJumpTarget, setModalJumpTarget] = useState<QuestionModalJumpTarget | null>(null);

  const unsavedChangesReport = useMemo(
    () =>
      buildBuilderUnsavedChangesReport({
        baselineDraft,
        currentDraft,
        baselineDestIds,
        currentDestIds,
        availableDestinations,
      }),
    [availableDestinations, baselineDestIds, baselineDraft, currentDestIds, currentDraft],
  );

  const clearModalJumpTarget = useCallback(() => {
    setModalJumpTarget(null);
  }, []);

  const jumpToDiffTarget = useCallback(
    (target: BuilderDiffJumpTarget) => {
      if (isCompactBuilder) {
        onCloseMobileDrawer();
      }
      if (target.kind === 'anchor') {
        onJumpToAnchor(
          target.tab,
          target.anchorId,
          target.anchorId.startsWith('builder-question-')
            ? target.anchorId.replace('builder-question-', '')
            : undefined,
        );
        return;
      }
      if (target.kind === 'questions_tab') {
        onSwitchTab('questions');
        return;
      }
      if (target.kind === 'flowchart_studio') {
        onOpenFlowchart();
        return;
      }
      if (target.kind === 'question_modal') {
        modalNonceRef.current += 1;
        onSwitchTab('questions');
        setModalJumpTarget({
          questionId: target.questionId,
          fieldKey: target.fieldKey,
          nonce: modalNonceRef.current,
        });
      }
    },
    [isCompactBuilder, onCloseMobileDrawer, onJumpToAnchor, onOpenFlowchart, onSwitchTab],
  );

  return {
    unsavedChangesReport,
    unsavedChangesCount: unsavedChangesReport.totalCount,
    modalJumpTarget,
    clearModalJumpTarget,
    jumpToDiffTarget,
  };
}
