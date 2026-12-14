'use client';

import { useEffect, useRef, useState } from 'react';
import { PauseIcon, PlayIcon, RotateCcwIcon } from 'lucide-react';
import {
  AnswerSummary,
  isPreviouslyAnsweredRecord,
  type ActiveAnswerRecord,
  type ReviewAnswerItem,
} from '@/entities/answer';
import { deriveFlow, type InterviewDefinition } from '@/entities/interview';
import { CompleteInterviewButton, RespondentCompletionDock } from '@/features/complete-interview';
import { fetchSessionReviewClient } from '@/features/submit-answer';
import { REVIEW_POLL_INTERVAL_MS } from '@/shared/config';
import { useT } from '@/shared/i18n';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/shared/ui/accordion';
import { Alert, AlertDescription } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';

interface AnswerReviewProps {
  sessionId: string;
  slug: string;
  definition: InterviewDefinition;
  activeAnswers: ActiveAnswerRecord[];
  pendingCount: number;
  pendingTranscriptCount?: number;
  failedCount: number;
  firstFailedCode: string | null;
  onRetrySync: () => void;
  onEditQuestion: (questionId: string) => void;
  onProceed?: () => void;
  proceedLabel?: string;
}

export function AnswerReview({
  sessionId,
  slug,
  definition,
  activeAnswers,
  pendingCount,
  pendingTranscriptCount: pendingTranscriptCountProp = 0,
  failedCount,
  firstFailedCode,
  onRetrySync,
  onEditQuestion,
  onProceed,
  proceedLabel,
}: AnswerReviewProps) {
  const t = useT(definition.locale);
  const [signedItems, setSignedItems] = useState<ReviewAnswerItem[] | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    if (pendingCount > 0) return;
    let active = true;
    fetchSessionReviewClient(sessionId)
      .then((res) => {
        if (active) setSignedItems(res.items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [pendingCount, sessionId, activeAnswers]);

  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  const flow = deriveFlow(
    definition,
    activeAnswers.map((a) => ({ questionId: a.questionId, polarity: a.polarity })),
  );
  const answerByQid = new Map(activeAnswers.map((a) => [a.questionId, a] as const));
  const questionByQid = new Map(definition.questions.map((q) => [q.id, q] as const));
  const signedByQid = new Map((signedItems ?? []).map((item) => [item.questionId, item] as const));

  const reviewList = flow.path
    .map((qid) => {
      const q = questionByQid.get(qid);
      const ans = answerByQid.get(qid);
      if (!q || q.type === 'end' || !ans) return null;
      const signed = signedByQid.get(qid);
      const polarityLabel =
        q.type === 'binary' && ans.polarity ? q[ans.polarity].label : null;
      const resolvedStatus =
        signed?.transcriptStatus ??
        ans.transcriptStatus ??
        (ans.transcript?.trim() ? 'done' : ans.inputMethod === 'voice' && ans.audioPath ? 'pending' : 'none');
      return {
        questionId: qid,
        prompt: q.prompt,
        inputMethod: ans.inputMethod,
        degradedReason: signed?.degradedReason ?? ans.degradedReason ?? null,
        transcript: signed?.transcript ?? ans.transcript,
        transcriptStatus: resolvedStatus,
        polarity: ans.polarity,
        polarityLabel,
        audioUrl: signed?.audioUrl ?? null,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const computedPendingTranscriptCount = reviewList.filter(
    (item) => item.transcriptStatus === 'pending',
  ).length;
  const pendingTranscriptCount = Math.max(pendingTranscriptCountProp, computedPendingTranscriptCount);
  const hasPendingTranscript = pendingCount === 0 && pendingTranscriptCount > 0;

  useEffect(() => {
    if (!hasPendingTranscript) return;
    let active = true;
    const timer = window.setInterval(() => {
      fetchSessionReviewClient(sessionId)
        .then((res) => {
          if (active) setSignedItems(res.items);
        })
        .catch(() => {});
    }, REVIEW_POLL_INTERVAL_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [hasPendingTranscript, sessionId]);

  function toggleAudio(questionId: string, url: string) {
    if (playingId === questionId && audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
      setPlayingId(null);
      return;
    }
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(url);
    audioRef.current = audio;
    setPlayingId(questionId);
    audio.onended = () => setPlayingId(null);
    void audio.play().catch(() => setPlayingId(null));
  }

  return (
    <div className="flex flex-1 flex-col gap-5 py-2">
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{t.reviewTitle}</h1>
        <p className="text-sm text-muted-foreground">{t.reviewSubtitle}</p>
      </div>

      {pendingCount > 0 ? (
        <Alert>
          <Spinner />
          <AlertDescription>{t.saving(pendingCount)}</AlertDescription>
        </Alert>
      ) : null}

      {failedCount > 0 ? (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-2">
            <span>{firstFailedCode ? (t.errors[firstFailedCode] ?? t.syncFailedHint) : t.syncFailedHint}</span>
            <Button type="button" size="sm" variant="outline" onClick={onRetrySync}>
              {t.retrySync}
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <Accordion multiple className="rounded-xl border border-border/80 bg-card px-4">
        {reviewList.map((item, idx) => (
          <AccordionItem key={item.questionId} value={item.questionId}>
            <AccordionTrigger className="py-3.5 text-sm font-medium">
              <span className="line-clamp-2 pr-3">
                {idx + 1}. {item.prompt}
              </span>
            </AccordionTrigger>
            <AccordionContent className="flex flex-col gap-3 pb-4">
              <AnswerSummary
                transcript={item.transcript}
                transcriptStatus={item.transcriptStatus}
                polarity={item.polarity}
                polarityLabel={item.polarityLabel}
                emptyLabel={
                  item.inputMethod === 'skip'
                    ? isPreviouslyAnsweredRecord(item)
                      ? t.previouslyAnsweredNote
                      : t.skippedAnswerNote
                    : t.noSpeechDetected
                }
                pendingLabel={t.transcriptPending}
                failedLabel={t.transcriptFailed}
              />

              <div className="flex flex-wrap gap-2 pt-1">
                {item.audioUrl ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => toggleAudio(item.questionId, item.audioUrl!)}
                  >
                    {playingId === item.questionId ? (
                      <PauseIcon data-icon="inline-start" />
                    ) : (
                      <PlayIcon data-icon="inline-start" />
                    )}
                    {playingId === item.questionId ? t.stopAudio : t.playAudio}
                  </Button>
                ) : null}

                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => onEditQuestion(item.questionId)}
                >
                  <RotateCcwIcon data-icon="inline-start" />
                  {t.changeAnswer}
                </Button>
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>

      <RespondentCompletionDock
        locale={definition.locale}
        pendingUploadCount={pendingCount}
        pendingTranscriptCount={pendingTranscriptCount}
        hasBlockingError={failedCount > 0}
        renderAction={(dockDisabled) =>
          onProceed ? (
            <Button
              type="button"
              size="lg"
              className="h-12 w-full rounded-xl"
              disabled={dockDisabled}
              onClick={onProceed}
            >
              {proceedLabel ?? t.continueToSelfie}
            </Button>
          ) : (
            <CompleteInterviewButton
              sessionId={sessionId}
              slug={slug}
              locale={definition.locale}
              disabled={dockDisabled}
            />
          )
        }
      />
    </div>
  );
}
