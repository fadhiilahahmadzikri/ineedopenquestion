'use client';

import { useMemo, useState } from 'react';
import type { FlowchartNodePositions, FlowchartOrientation } from '@/entities/interview';
import type { BuilderQuestion, InterviewBuilderDraft } from './builder';
import { collectSessionEditedQuestionIds } from './builder-mutations';
import { computeArrangedFlowchartLayout } from './flowchart-layout-engine';

interface SessionBaselineSnapshot {
  draft: InterviewBuilderDraft;
  questions: readonly BuilderQuestion[];
  positions: FlowchartNodePositions | undefined;
  orientation: FlowchartOrientation;
}

export interface SessionEditedQuestionsState {
  sessionBaselineQuestions: readonly BuilderQuestion[];
  sessionBaselinePositions: FlowchartNodePositions | undefined;
  sessionEditedIds: Set<string>;
}

/**
 * Tracks questions modified during the current browser session relative to the
 * initial loaded draft. Keeps the session baseline across intermediate saves
 * and ignores global position shifts caused by orientation changes.
 */
export function useSessionEditedQuestions(
  draft: InterviewBuilderDraft,
): SessionEditedQuestionsState {
  const [sessionBaseline] = useState<SessionBaselineSnapshot>(() => ({
    draft,
    questions: draft.questions,
    positions: draft.flowchartPositions,
    orientation: draft.flowchartOrientation ?? 'horizontal',
  }));

  const currentOrientation = draft.flowchartOrientation ?? 'horizontal';
  const sameOrientation = currentOrientation === sessionBaseline.orientation;

  const resolvedBaselinePositions = useMemo(() => {
    if (!sameOrientation) return undefined;
    if (sessionBaseline.positions) return sessionBaseline.positions;
    if (!draft.flowchartPositions) return undefined;
    return computeArrangedFlowchartLayout(sessionBaseline.draft, sessionBaseline.orientation)
      .positions;
  }, [sameOrientation, sessionBaseline, draft.flowchartPositions]);

  const sessionEditedIds = useMemo(
    () =>
      collectSessionEditedQuestionIds({
        baselineQuestions: sessionBaseline.questions,
        currentQuestions: draft.questions,
        baselinePositions: resolvedBaselinePositions,
        currentPositions:
          sameOrientation && resolvedBaselinePositions ? draft.flowchartPositions : undefined,
      }),
    [sessionBaseline.questions, draft.questions, resolvedBaselinePositions, sameOrientation, draft.flowchartPositions],
  );

  return {
    sessionBaselineQuestions: sessionBaseline.questions,
    sessionBaselinePositions: resolvedBaselinePositions,
    sessionEditedIds,
  };
}
