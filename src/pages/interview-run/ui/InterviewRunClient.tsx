'use client';

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import type { ActiveAnswerRecord } from '@/entities/answer';
import {
  computeProgress,
  deriveFlow,
  makePostMediaAudioId,
  resolveSelfieConfig,
  type ActiveAnswer,
  type InterviewDefinition,
} from '@/entities/interview';
import { useInterviewPresence } from '@/entities/session';
import { useSelfieOutboxStatus } from '@/features/capture-selfie';
import { completeSessionClient } from '@/features/complete-interview';
import { usePromptAudio } from '@/features/play-question-audio';
import {
  fetchSessionSnapshotAnswersClient,
  useOutboxStatus,
} from '@/features/submit-answer';
import { OPENING_GREETING_ID, PAGE_ROUTES, REVIEW_POLL_INTERVAL_MS } from '@/shared/config';
import { useT } from '@/shared/i18n';
import type { TimedSrtWord } from '@/shared/lib/stt';
import { staggeredToast } from '@/shared/lib/toast';
import { InterviewHeader, type VisitedQuestionNavItem } from '@/widgets/interview-header';
import { InterviewStage, type InterviewStageHandle } from '@/widgets/interview-stage';
import { InterviewPostReviewStage, type PostReviewStage } from './InterviewPostReviewStage';
import { OpeningGreetingStep } from './OpeningGreetingStep';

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

const OPENING_DISMISSED_KEY_PREFIX = 'oq:opening_dismissed:';
const OPENING_DISMISSED_EVENT = 'oq:opening_dismissed_change';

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
  const [postMediaAudioQuestionId, setPostMediaAudioQuestionId] = useState<string | null>(null);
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

  const subscribeOpeningDismissed = useCallback((onStoreChange: () => void) => {
    if (typeof window === 'undefined') return () => {};
    window.addEventListener(OPENING_DISMISSED_EVENT, onStoreChange);
    window.addEventListener('storage', onStoreChange);
    return () => {
      window.removeEventListener(OPENING_DISMISSED_EVENT, onStoreChange);
      window.removeEventListener('storage', onStoreChange);
    };
  }, []);

  const storedIntroDismissed = useSyncExternalStore(
    subscribeOpeningDismissed,
    () => {
      try {
        return window.sessionStorage.getItem(`${OPENING_DISMISSED_KEY_PREFIX}${sessionId}`) === '1';
      } catch {
        return false;
      }
    },
    () => false,
  );

  const openingConfig = definition.settings.opening;
  const openingAudioSrc = questionAudioMap[OPENING_GREETING_ID] ?? null;
  const hasOpeningGreeting = Boolean(
    openingConfig?.enabled &&
      (openingConfig.message?.trim() || openingConfig.title?.trim() || openingAudioSrc),
  );
  const introDismissed = answers.length > 0 || storedIntroDismissed;
  const isOnIntro = hasOpeningGreeting && !introDismissed;

  const handleDismissOpening = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(`${OPENING_DISMISSED_KEY_PREFIX}${sessionId}`, '1');
      window.dispatchEvent(new Event(OPENING_DISMISSED_EVENT));
    } catch {
      // Ignore storage access restrictions.
    }
  }, [sessionId]);

  const isOnReview = flow.complete && editingQuestionId === null;
  const targetQuestion = isOnReview
    ? undefined
    : questionById.get(editingQuestionId ?? flow.currentId);
  const activeQuestionId =
    targetQuestion && targetQuestion.type !== 'end' ? targetQuestion.id : flow.currentId;

  const existingAnswer = targetQuestion
    ? (answers.find((a) => a.questionId === targetQuestion.id) ?? null)
    : null;

  const bridgingAudioSrc =
    !isOnIntro && targetQuestion && targetQuestion.type !== 'end'
      ? (questionAudioMap[targetQuestion.id] ?? null)
      : null;
  const postMediaNodeId = makePostMediaAudioId(activeQuestionId);
  const postMediaAudioSrc =
    !isOnIntro && targetQuestion && targetQuestion.type !== 'end'
      ? (questionAudioMap[postMediaNodeId] ?? null)
      : null;
  const activeAudioBeat: 'bridging' | 'post_media' =
    !isOnIntro &&
    targetQuestion &&
    targetQuestion.type !== 'end' &&
    postMediaAudioSrc &&
    postMediaAudioQuestionId === targetQuestion.id
      ? 'post_media'
      : 'bridging';
  const activeAudioSrc =
    activeAudioBeat === 'post_media' ? postMediaAudioSrc : bridgingAudioSrc;
  const activeAudioTrackQuestionId =
    activeAudioBeat === 'post_media' ? postMediaNodeId : activeQuestionId;

  const promptAudio = usePromptAudio({
    src: activeAudioSrc,
    questionId: activeAudioTrackQuestionId,
    autoPlay: existingAnswer === null,
    onAutoEnded: () => {
      if (activeAudioBeat === 'post_media') {
        stageRef.current?.openAfterPostMediaAudio();
        return;
      }
      stageRef.current?.openAfterPromptAudio();
    },
  });

  const helperText =
    targetQuestion && targetQuestion.type !== 'end' ? targetQuestion.helper?.trim() : undefined;

  useEffect(() => {
    staggeredToast.dismissScope('question-context');
    if (!isOnIntro && !isOnReview && helperText) {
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
  }, [activeQuestionId, helperText, isOnIntro, isOnReview]);

  useEffect(() => {
    if (!isOnIntro && !isOnReview && promptAudio.playbackBlocked) {
      staggeredToast.enqueue({
        id: `audio-blocked:${activeQuestionId}`,
        scope: 'question-context',
        message: t.audioAutoplayBlockedHint,
        durationMs: 5500,
      });
    }
  }, [
    activeQuestionId,
    isOnIntro,
    isOnReview,
    promptAudio.playbackBlocked,
    t.audioAutoplayBlockedHint,
  ]);

  const pendingTranscriptCount = answers.filter(
    (a) => a.transcriptStatus === 'pending',
  ).length;
  const hasPendingTranscript = outbox.pendingCount === 0 && pendingTranscriptCount > 0;

  useEffect(() => {
    if (pendingTranscriptCount === 0) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [pendingTranscriptCount]);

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
    setPostMediaAudioQuestionId(null);
    setEditingQuestionId(previousQuestionId);
  }, [previousQuestionId, promptAudio]);

  const handleSelectQuestion = useCallback(
    (questionId: string) => {
      promptAudio.stopAudio();
      setPostMediaAudioQuestionId(null);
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
      setPostMediaAudioQuestionId(null);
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
    return (
      <InterviewPostReviewStage
        tenantId={tenantId}
        sessionId={sessionId}
        slug={slug}
        definition={definition}
        selfieConfig={selfieConfig}
        answers={answers}
        activeQuestionId={activeQuestionId}
        previousQuestionId={previousQuestionId}
        visitedQuestions={visitedQuestions}
        postReviewStage={postReviewStage}
        effectiveHasSelfie={effectiveHasSelfie}
        skippedSelfie={skippedSelfie}
        selfieVersion={selfieVersion}
        outbox={outbox}
        selfieOutbox={selfieOutbox}
        onGoBack={handleGoBack}
        onSelectQuestion={handleSelectQuestion}
        onEditQuestion={(qid) => setEditingQuestionId(qid)}
        onSetPostReviewStage={setPostReviewStage}
        onCapturedSelfie={() => {
          setHasSelfie(true);
          setSkippedSelfie(false);
          setSelfieVersion((v) => v + 1);
          setPostReviewStage('final_confirm');
        }}
        onSkipSelfie={() => {
          setSkippedSelfie(true);
          setPostReviewStage('final_confirm');
        }}
      />
    );
  }

  if (isOnIntro) {
    return (
      <div className="flex flex-1 flex-col justify-between gap-6 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <InterviewHeader
          slug={slug}
          locale={definition.locale}
          percent={0}
          previousQuestionId={null}
          currentQuestionId={OPENING_GREETING_ID}
          visitedQuestions={visitedQuestions}
          isEditing={false}
          onGoBack={() => {}}
          onSelectQuestion={() => {}}
        />

        <OpeningGreetingStep
          locale={definition.locale}
          title={openingConfig?.title}
          message={openingConfig?.message}
          openingAudioSrc={openingAudioSrc}
          openingAudioSrt={openingConfig?.promptAudioSrt}
          openingAudioWords={questionAudioWordsMap[OPENING_GREETING_ID]}
          onContinue={handleDismissOpening}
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
        onReturnToLatest={() => {
          setPostMediaAudioQuestionId(null);
          setEditingQuestionId(null);
        }}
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
        hasBridgingAudio={Boolean(bridgingAudioSrc)}
        hasPostMediaAudio={Boolean(postMediaAudioSrc)}
        activeAudioBeat={activeAudioBeat}
        hasPromptAudio={promptAudio.hasAudio}
        isPromptAudioPlaying={promptAudio.isPlaying}
        isPromptAudioBlocked={promptAudio.playbackBlocked}
        promptAudioLoadFailed={promptAudio.loadFailed}
        hasPromptAudioFinished={promptAudio.hasCompletedOnce}
        promptAudioTimeSec={promptAudio.currentTimeSec}
        promptAudioWords={questionAudioWordsMap[activeAudioTrackQuestionId]}
        onStartPostMediaAudio={() => setPostMediaAudioQuestionId(targetQuestion.id)}
        onReplayPromptAudio={promptAudio.replayAudio}
        onStopPromptAudio={promptAudio.stopAudio}
        onRetryOutbox={outbox.retry}
        onCommitAnswer={handleCommitAnswer}
        onCancelEdit={() => {
          setPostMediaAudioQuestionId(null);
          setEditingQuestionId(null);
        }}
      />
    </div>
  );
}
