'use client';

import { useCallback, useState } from 'react';
import type { ResolvedPromptMedia } from '@/entities/interview';

interface UseStageMediaGateParams {
  questionId: string;
  media: ResolvedPromptMedia | null;
  hasBridgingAudio: boolean;
  hasPostMediaAudio: boolean;
  hasExistingAnswer: boolean;
  onStopPromptAudio: () => void;
  onStartPostMediaAudio: () => void;
  onProceedToAnswer: () => void;
}

/**
 * Coordinates the 3-beat progression around question reference media:
 * 1) Optional bridging audio -> `handleAfterAudio()` opens fullscreen media.
 * 2) Fullscreen media (image can close immediately; video auto-closes on end or manual exit).
 * 3) Optional post-media closing audio (`handleCompleteMedia` -> `onStartPostMediaAudio`) ->
 *    `handleAfterPostMediaAudio()` unlocks & raises the answer drawer.
 */
export function useStageMediaGate({
  questionId,
  media,
  hasBridgingAudio,
  hasPostMediaAudio,
  hasExistingAnswer,
  onStopPromptAudio,
  onStartPostMediaAudio,
  onProceedToAnswer,
}: UseStageMediaGateParams) {
  const [openQuestionId, setOpenQuestionId] = useState<string | null>(null);
  const [completedQuestionIds, setCompletedQuestionIds] = useState<Set<string>>(() => new Set());
  const [completedPostMediaIds, setCompletedPostMediaIds] = useState<Set<string>>(() => new Set());
  const [replaying, setReplaying] = useState(false);

  const hasCompletedMedia = completedQuestionIds.has(questionId);
  const hasCompletedPostMedia = !hasPostMediaAudio || completedPostMediaIds.has(questionId);

  const shouldAutoOpenOnEntry = Boolean(
    media &&
      !hasBridgingAudio &&
      !hasExistingAnswer &&
      media.autoPlayAfterAudio &&
      !hasCompletedMedia,
  );

  const isMediaModalOpen =
    media !== null && (openQuestionId === questionId || shouldAutoOpenOnEntry);

  const handleAfterAudio = useCallback(() => {
    if (media && !hasExistingAnswer && !hasCompletedMedia) {
      setReplaying(false);
      setOpenQuestionId(questionId);
      return;
    }
    onProceedToAnswer();
  }, [hasCompletedMedia, hasExistingAnswer, media, onProceedToAnswer, questionId]);

  const handleCompleteMedia = useCallback(() => {
    const wasReplay = replaying;
    setOpenQuestionId(null);
    setReplaying(false);
    setCompletedQuestionIds((prev) => {
      if (prev.has(questionId)) return prev;
      const next = new Set(prev);
      next.add(questionId);
      return next;
    });
    if (wasReplay) {
      return;
    }
    if (hasPostMediaAudio && !hasExistingAnswer && !completedPostMediaIds.has(questionId)) {
      onStartPostMediaAudio();
      return;
    }
    onProceedToAnswer();
  }, [
    completedPostMediaIds,
    hasExistingAnswer,
    hasPostMediaAudio,
    onProceedToAnswer,
    onStartPostMediaAudio,
    questionId,
    replaying,
  ]);

  const handleAfterPostMediaAudio = useCallback(() => {
    setCompletedPostMediaIds((prev) => {
      if (prev.has(questionId)) return prev;
      const next = new Set(prev);
      next.add(questionId);
      return next;
    });
    onProceedToAnswer();
  }, [onProceedToAnswer, questionId]);

  const markMediaFlowBypassed = useCallback(() => {
    setCompletedQuestionIds((prev) => {
      if (prev.has(questionId)) return prev;
      const next = new Set(prev);
      next.add(questionId);
      return next;
    });
    setCompletedPostMediaIds((prev) => {
      if (prev.has(questionId)) return prev;
      const next = new Set(prev);
      next.add(questionId);
      return next;
    });
  }, [questionId]);

  const handleReplayMedia = useCallback(() => {
    if (!media) return;
    onStopPromptAudio();
    setReplaying(true);
    setOpenQuestionId(questionId);
  }, [media, onStopPromptAudio, questionId]);

  return {
    isMediaModalOpen,
    hasCompletedMedia,
    hasCompletedPostMedia,
    handleAfterAudio,
    handleCompleteMedia,
    handleAfterPostMediaAudio,
    markMediaFlowBypassed,
    handleReplayMedia,
  };
}
