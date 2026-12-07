'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { ActiveAnswerRecord } from '@/entities/answer';
import {
  computeProgress,
  deriveFlow,
  type ActiveAnswer,
  type InterviewDefinition,
} from '@/entities/interview';
import { completeSessionClient } from '@/features/complete-interview';
import { useOutboxStatus } from '@/features/submit-answer';
import { PAGE_ROUTES } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { Spinner } from '@/shared/ui/spinner';
import { AnswerReview } from '@/widgets/answer-review';
import { InterviewHeader } from '@/widgets/interview-header';
import { InterviewStage } from '@/widgets/interview-stage';

interface InterviewRunClientProps {
  sessionId: string;
  slug: string;
  definition: InterviewDefinition;
  questionAudioMap: Record<string, string>;
  initialAnswers: ActiveAnswerRecord[];
}

export function InterviewRunClient({
  sessionId,
  slug,
  definition,
  questionAudioMap,
  initialAnswers,
}: InterviewRunClientProps) {
  const t = useT(definition.locale);
  const router = useRouter();
  const [answers, setAnswers] = useState<ActiveAnswerRecord[]>(initialAnswers);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const autoCompletingRef = useRef(false);
  const outbox = useOutboxStatus(sessionId);

  const questionById = useMemo(
    () => new Map(definition.questions.map((q) => [q.id, q] as const)),
    [definition.questions],
  );

  const activeForFlow: ActiveAnswer[] = useMemo(
    () => answers.map((a) => ({ questionId: a.questionId, polarity: a.polarity })),
    [answers],
  );

  const flow = useMemo(() => deriveFlow(definition, activeForFlow), [activeForFlow, definition]);
  const progress = useMemo(
    () => computeProgress(definition, activeForFlow),
    [activeForFlow, definition],
  );

  useEffect(() => {
    if (
      !flow.complete ||
      editingQuestionId !== null ||
      definition.settings.review.finalReview ||
      !outbox.isIdle ||
      autoCompletingRef.current
    ) {
      return;
    }
    autoCompletingRef.current = true;
    void completeSessionClient(sessionId)
      .then(() => router.push(PAGE_ROUTES.INTERVIEW_DONE(slug)))
      .catch(() => {
        autoCompletingRef.current = false;
      });
  }, [
    definition.settings.review.finalReview,
    editingQuestionId,
    flow.complete,
    outbox.isIdle,
    router,
    sessionId,
    slug,
  ]);

  const handleCommitAnswer = useCallback(
    (record: ActiveAnswerRecord, droppedIds: Set<string>) => {
      setAnswers((prev) => [
        ...prev.filter((a) => a.questionId !== record.questionId && !droppedIds.has(a.questionId)),
        record,
      ]);
      setEditingQuestionId(null);
    },
    [],
  );

  if (flow.complete && editingQuestionId === null) {
    if (!definition.settings.review.finalReview) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
          <Spinner className="size-6" />
          <p className="text-sm text-muted-foreground">{t.saving(outbox.pendingCount)}</p>
        </div>
      );
    }

    return (
      <div className="flex flex-1 flex-col gap-4">
        <InterviewHeader
          slug={slug}
          locale={definition.locale}
          questionNumber={progress.questionNumber}
          percent={100}
        />
        <AnswerReview
          sessionId={sessionId}
          slug={slug}
          definition={definition}
          activeAnswers={answers}
          pendingCount={outbox.pendingCount}
          failedCount={outbox.failedCount}
          firstFailedCode={outbox.firstFailedCode}
          onRetrySync={outbox.retry}
          onEditQuestion={(qid) => setEditingQuestionId(qid)}
        />
      </div>
    );
  }

  const targetQuestion = questionById.get(editingQuestionId ?? flow.currentId);
  if (!targetQuestion || targetQuestion.type === 'end') {
    return null;
  }

  return (
    <div className="flex flex-1 flex-col justify-between gap-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <InterviewHeader
        slug={slug}
        locale={definition.locale}
        questionNumber={progress.questionNumber}
        percent={progress.percent}
      />

      <InterviewStage
        sessionId={sessionId}
        definition={definition}
        targetQuestion={targetQuestion}
        questionAudioUrl={questionAudioMap[targetQuestion.id] ?? null}
        activeForFlow={activeForFlow}
        isEditing={editingQuestionId !== null}
        outboxPendingCount={outbox.pendingCount}
        outboxFailedCount={outbox.failedCount}
        outboxFirstFailedCode={outbox.firstFailedCode}
        onRetryOutbox={outbox.retry}
        onCommitAnswer={handleCommitAnswer}
        onCancelEdit={() => setEditingQuestionId(null)}
      />
    </div>
  );
}
