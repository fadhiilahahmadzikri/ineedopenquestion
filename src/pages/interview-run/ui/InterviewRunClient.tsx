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
import { useInterviewPresence } from '@/entities/session';
import { completeSessionClient } from '@/features/complete-interview';
import { usePromptAudio } from '@/features/play-question-audio';
import { fetchSessionSnapshotAnswersClient, useOutboxStatus } from '@/features/submit-answer';
import { PAGE_ROUTES, REVIEW_POLL_INTERVAL_MS } from '@/shared/config';
import { useT } from '@/shared/i18n';
import type { TimedSrtWord } from '@/shared/lib/stt';
import { staggeredToast } from '@/shared/lib/toast';
import { Spinner } from '@/shared/ui/spinner';
import { AnswerReview } from '@/widgets/answer-review';
import { InterviewHeader, type VisitedQuestionNavItem } from '@/widgets/interview-header';
import { InterviewStage, type InterviewStageHandle } from '@/widgets/interview-stage';

interface InterviewRunClientProps {
  sessionId: string;
  interviewId: string;
  presenceKey: string;
  slug: string;
  definition: InterviewDefinition;
  questionAudioMap: Record<string, string>;
  questionAudioWordsMap?: Record<string, TimedSrtWord[]>;
  initialAnswers: ActiveAnswerRecord[];
}

export function InterviewRunClient({
  sessionId,
  interviewId,
  presenceKey,
  slug,
  definition,
  questionAudioMap,
  questionAudioWordsMap = {},
  initialAnswers,
}: InterviewRunClientProps) {
  const t = useT(definition.locale);
  const router = useRouter();
  const [answers, setAnswers] = useState<ActiveAnswerRecord[]>(initialAnswers);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const autoCompletingRef = useRef(false);
  const stageRef = useRef<InterviewStageHandle | null>(null);
  const outbox = useOutboxStatus(sessionId);
  useInterviewPresence({ presenceKey, interviewId });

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

  const isOnReview = flow.complete && editingQuestionId === null;
  const targetQuestion = isOnReview
    ? undefined
    : questionById.get(editingQuestionId ?? flow.currentId);
  const activeQuestionId =
    targetQuestion && targetQuestion.type !== 'end' ? targetQuestion.id : flow.currentId;

  const existingAnswer = targetQuestion
    ? (answers.find((a) => a.questionId === targetQuestion.id) ?? null)
    : null;

  const activeAudioSrc =
    targetQuestion && targetQuestion.type !== 'end'
      ? (questionAudioMap[targetQuestion.id] ?? null)
      : null;

  const promptAudio = usePromptAudio({
    src: activeAudioSrc,
    questionId: activeQuestionId,
    autoPlay: existingAnswer === null,
    onAutoEnded: () => {
      stageRef.current?.openAfterPromptAudio();
    },
  });

  const helperText =
    targetQuestion && targetQuestion.type !== 'end' ? targetQuestion.helper?.trim() : undefined;

  useEffect(() => {
    staggeredToast.dismissScope('question-context');
    if (!isOnReview && helperText) {
      staggeredToast.enqueue({
        id: `helper:${activeQuestionId}`,
        scope: 'question-context',
        message: helperText,
        durationMs: 6500,
      });
    }
    return () => {
      staggeredToast.dismissScope('question-context');
    };
  }, [activeQuestionId, helperText, isOnReview]);

  useEffect(() => {
    if (!isOnReview && promptAudio.playbackBlocked) {
      staggeredToast.enqueue({
        id: `audio-blocked:${activeQuestionId}`,
        scope: 'question-context',
        message: t.audioAutoplayBlockedHint,
        durationMs: 5500,
      });
    }
  }, [activeQuestionId, isOnReview, promptAudio.playbackBlocked, t.audioAutoplayBlockedHint]);

  const hasPendingTranscript =
    !isOnReview &&
    outbox.pendingCount === 0 &&
    answers.some((a) => a.transcriptStatus === 'pending');

  useEffect(() => {
    if (!hasPendingTranscript) return;
    let active = true;
    const timer = window.setInterval(() => {
      void fetchSessionSnapshotAnswersClient(sessionId)
        .then((latest) => {
          if (!active) return;
          setAnswers((prev) => {
            const byId = new Map(latest.map((item) => [item.id, item] as const));
            let changed = false;
            const next = prev.map((local) => {
              const server = byId.get(local.id);
              if (!server) return local;
              if (
                server.transcript !== local.transcript ||
                server.transcriptStatus !== local.transcriptStatus ||
                server.transcriptError !== local.transcriptError
              ) {
                changed = true;
                return server;
              }
              return local;
            });
            return changed ? next : prev;
          });
        })
        .catch(() => {});
    }, REVIEW_POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [hasPendingTranscript, sessionId]);

  const nonEndPathIds = useMemo(
    () =>
      flow.path.filter((id) => {
        const q = questionById.get(id);
        return Boolean(q && q.type !== 'end');
      }),
    [flow.path, questionById],
  );

  const answeredSet = useMemo(() => new Set(answers.map((a) => a.questionId)), [answers]);

  const visitedQuestions: VisitedQuestionNavItem[] = useMemo(
    () =>
      nonEndPathIds.map((id) => {
        const q = questionById.get(id);
        return {
          id,
          prompt: q && q.type !== 'end' ? q.prompt : id,
          answered: answeredSet.has(id),
        };
      }),
    [answeredSet, nonEndPathIds, questionById],
  );

  const previousQuestionId = useMemo(() => {
    if (isOnReview) {
      return nonEndPathIds[nonEndPathIds.length - 1] ?? null;
    }
    const idx = nonEndPathIds.indexOf(activeQuestionId);
    return idx > 0 ? (nonEndPathIds[idx - 1] ?? null) : null;
  }, [activeQuestionId, isOnReview, nonEndPathIds]);

  const handleGoBack = useCallback(() => {
    if (!previousQuestionId) return;
    promptAudio.stopAudio();
    setEditingQuestionId(previousQuestionId);
  }, [previousQuestionId, promptAudio]);

  const handleSelectQuestion = useCallback(
    (questionId: string) => {
      promptAudio.stopAudio();
      if (questionId === flow.currentId && !flow.complete) {
        setEditingQuestionId(null);
      } else {
        setEditingQuestionId(questionId);
      }
    },
    [flow.complete, flow.currentId, promptAudio],
  );

  const handleCommitAnswer = useCallback(
    (record: ActiveAnswerRecord, droppedIds: Set<string>) => {
      const updated = [
        ...answers.filter((a) => a.questionId !== record.questionId && !droppedIds.has(a.questionId)),
        record,
      ];
      setAnswers(updated);
      setEditingQuestionId(null);

      if (!definition.settings.review.finalReview) {
        const nextFlow = deriveFlow(
          definition,
          updated.map((a) => ({ questionId: a.questionId, polarity: a.polarity })),
        );
        if (nextFlow.complete && !autoCompletingRef.current) {
          autoCompletingRef.current = true;
          void completeSessionClient(sessionId)
            .then(() => router.push(PAGE_ROUTES.INTERVIEW_DONE(slug)))
            .catch(() => {
              autoCompletingRef.current = false;
            });
        }
      }
    },
    [answers, definition, router, sessionId, slug],
  );

  if (isOnReview) {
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
          percent={100}
          previousQuestionId={previousQuestionId}
          currentQuestionId={activeQuestionId}
          visitedQuestions={visitedQuestions}
          isEditing={false}
          onGoBack={handleGoBack}
          onSelectQuestion={handleSelectQuestion}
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

  if (!targetQuestion || targetQuestion.type === 'end') {
    return null;
  }

  return (
    <div className="flex flex-1 flex-col justify-between gap-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
      <InterviewHeader
        slug={slug}
        locale={definition.locale}
        percent={progress.percent}
        previousQuestionId={previousQuestionId}
        currentQuestionId={targetQuestion.id}
        visitedQuestions={visitedQuestions}
        isEditing={editingQuestionId !== null}
        hasPromptAudio={promptAudio.hasAudio}
        isPromptAudioPlaying={promptAudio.isPlaying}
        isPromptAudioBlocked={promptAudio.playbackBlocked}
        onGoBack={handleGoBack}
        onSelectQuestion={handleSelectQuestion}
        onReturnToLatest={() => setEditingQuestionId(null)}
        onTogglePromptAudio={promptAudio.toggleOrReplay}
      />

      <InterviewStage
        ref={stageRef}
        sessionId={sessionId}
        definition={definition}
        targetQuestion={targetQuestion}
        activeForFlow={activeForFlow}
        existingAnswer={existingAnswer}
        isEditing={editingQuestionId !== null}
        outboxPendingCount={outbox.pendingCount}
        outboxFailedCount={outbox.failedCount}
        outboxFirstFailedCode={outbox.firstFailedCode}
        hasPromptAudio={promptAudio.hasAudio}
        isPromptAudioPlaying={promptAudio.isPlaying}
        promptAudioTimeSec={promptAudio.currentTimeSec}
        promptAudioWords={questionAudioWordsMap[targetQuestion.id]}
        onReplayPromptAudio={promptAudio.replayAudio}
        onStopPromptAudio={promptAudio.stopAudio}
        onRetryOutbox={outbox.retry}
        onCommitAnswer={handleCommitAnswer}
        onCancelEdit={() => setEditingQuestionId(null)}
      />
    </div>
  );
}
