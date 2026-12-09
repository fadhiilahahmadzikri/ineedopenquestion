'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { ActiveAnswerRecord } from '@/entities/answer';
import {
  computeProgress,
  deriveFlow,
  formatSelfieAspectLabel,
  resolveSelfieConfig,
  type ActiveAnswer,
  type InterviewDefinition,
} from '@/entities/interview';
import { useInterviewPresence } from '@/entities/session';
import { SelfieCaptureStep, useSelfieOutboxStatus } from '@/features/capture-selfie';
import { completeSessionClient } from '@/features/complete-interview';
import { usePromptAudio } from '@/features/play-question-audio';
import {
  fetchSessionSnapshotAnswersClient,
  useOutboxStatus,
  waitForAnswerOutboxSettled,
} from '@/features/submit-answer';
import { API_ROUTES, PAGE_ROUTES, REVIEW_POLL_INTERVAL_MS } from '@/shared/config';
import { useT } from '@/shared/i18n';
import type { TimedSrtWord } from '@/shared/lib/stt';
import { staggeredToast } from '@/shared/lib/toast';
import { Spinner } from '@/shared/ui/spinner';
import { AnswerReview } from '@/widgets/answer-review';
import { InterviewHeader, type VisitedQuestionNavItem } from '@/widgets/interview-header';
import { InterviewStage, type InterviewStageHandle } from '@/widgets/interview-stage';
import { FinalConfirmationStep } from './FinalConfirmationStep';

interface InterviewRunClientProps {
  tenantId: string;
  sessionId: string;
  interviewId: string;
  presenceKey: string;
  slug: string;
  definition: InterviewDefinition;
  questionAudioMap: Record<string, string>;
  questionAudioWordsMap?: Record<string, TimedSrtWord[]>;
  initialAnswers: ActiveAnswerRecord[];
  initialHasSelfie?: boolean;
}

type PostReviewStage = 'review' | 'selfie' | 'final_confirm';

export function InterviewRunClient({
  tenantId,
  sessionId,
  interviewId,
  presenceKey,
  slug,
  definition,
  questionAudioMap,
  questionAudioWordsMap = {},
  initialAnswers,
  initialHasSelfie = false,
}: InterviewRunClientProps) {
  const t = useT(definition.locale);
  const router = useRouter();
  const selfieConfig = useMemo(() => resolveSelfieConfig(definition), [definition]);
  const [answers, setAnswers] = useState<ActiveAnswerRecord[]>(initialAnswers);
  const [editingQuestionId, setEditingQuestionId] = useState<string | null>(null);
  const [hasSelfie, setHasSelfie] = useState(initialHasSelfie);
  const [skippedSelfie, setSkippedSelfie] = useState(false);
  const [selfieVersion, setSelfieVersion] = useState(0);
  const [postReviewStage, setPostReviewStage] = useState<PostReviewStage>(() => {
    if (definition.settings.review.finalReview) return 'review';
    if (selfieConfig.mode === 'disabled') return 'review';
    return initialHasSelfie ? 'final_confirm' : 'selfie';
  });
  const autoCompletingRef = useRef(false);
  const stageRef = useRef<InterviewStageHandle | null>(null);
  const outbox = useOutboxStatus(sessionId);
  const selfieOutbox = useSelfieOutboxStatus(sessionId);
  const effectiveHasSelfie = hasSelfie || selfieOutbox.hasPending || selfieOutbox.hasFailed;
  useInterviewPresence({ tenantId, presenceKey, interviewId });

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
        if (nextFlow.complete) {
          if (selfieConfig.mode === 'disabled') {
            if (!autoCompletingRef.current) {
              autoCompletingRef.current = true;
              void completeSessionClient(sessionId)
                .then(() => router.replace(PAGE_ROUTES.INTERVIEW_DONE(slug)))
                .catch(() => {
                  autoCompletingRef.current = false;
                });
            }
          } else {
            setPostReviewStage(effectiveHasSelfie || skippedSelfie ? 'final_confirm' : 'selfie');
          }
        }
      }
    },
    [answers, definition, effectiveHasSelfie, router, selfieConfig.mode, sessionId, skippedSelfie, slug],
  );

  if (isOnReview) {
    if (selfieConfig.mode === 'disabled') {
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

    const aspectRatioLabel = formatSelfieAspectLabel(definition);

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

        {postReviewStage === 'review' && definition.settings.review.finalReview ? (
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
            onProceed={() =>
              setPostReviewStage(effectiveHasSelfie || skippedSelfie ? 'final_confirm' : 'selfie')
            }
            proceedLabel={t.continueToSelfie}
          />
        ) : postReviewStage === 'selfie' ? (
          <SelfieCaptureStep
            sessionId={sessionId}
            locale={definition.locale}
            mode={selfieConfig.mode}
            aspectRatioLabel={aspectRatioLabel}
            ratioValue={selfieConfig.ratioValue}
            canGoBackToReview={definition.settings.review.finalReview}
            onCapturedSuccess={() => {
              setHasSelfie(true);
              setSkippedSelfie(false);
              setSelfieVersion((v) => v + 1);
              setPostReviewStage('final_confirm');
            }}
            onSkip={
              selfieConfig.mode === 'optional'
                ? () => {
                    setSkippedSelfie(true);
                    setPostReviewStage('final_confirm');
                  }
                : undefined
            }
            onBackToReview={() => setPostReviewStage('review')}
          />
        ) : (
          <FinalConfirmationStep
            sessionId={sessionId}
            slug={slug}
            locale={definition.locale}
            answerCount={answers.length}
            selfieMode={selfieConfig.mode}
            aspectRatioLabel={aspectRatioLabel}
            hasSelfie={effectiveHasSelfie}
            selfieSrc={
              effectiveHasSelfie
                ? (selfieOutbox.localPreviewUrl ??
                  `${API_ROUTES.SESSION_SELFIE(sessionId)}?v=${selfieVersion}`)
                : null
            }
            ratioValue={selfieConfig.ratioValue}
            pendingCount={outbox.pendingCount}
            failedCount={outbox.failedCount}
            firstFailedCode={outbox.firstFailedCode}
            selfieSyncPending={selfieOutbox.hasPending}
            selfieSyncFailed={selfieOutbox.hasFailed}
            selfieSyncErrorCode={selfieOutbox.errorCode}
            onRetrySync={outbox.retry}
            onRetrySelfieSync={selfieOutbox.retry}
            onBeforeComplete={async () => {
              const answersOk = await waitForAnswerOutboxSettled(sessionId);
              if (!answersOk) {
                toast.error(t.syncFailedHint);
                return false;
              }
              const selfieRes = await selfieOutbox.waitUntilSettled();
              if (!selfieRes.ok) {
                toast.error(t.errors[selfieRes.errorCode] ?? t.selfieSyncFailed);
                return false;
              }
              return true;
            }}
            onChangeSelfie={() => setPostReviewStage('selfie')}
            onBackToReview={
              definition.settings.review.finalReview
                ? () => setPostReviewStage('review')
                : undefined
            }
          />
        )}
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
        isPromptAudioBlocked={promptAudio.playbackBlocked}
        promptAudioLoadFailed={promptAudio.loadFailed}
        hasPromptAudioFinished={promptAudio.hasCompletedOnce}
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
