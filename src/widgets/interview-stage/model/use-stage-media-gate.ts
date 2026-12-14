'use client';

import { useCallback, useState } from 'react';
import type { ResolvedPromptMedia } from '@/entities/interview';

interface UseStageMediaGateParams {
  questionId: string;
  media: ResolvedPromptMedia | null;
  hasPromptAudio: boolean;
  hasExistingAnswer: boolean;
  onStopPromptAudio: () => void;
  onProceedToAnswer: () => void;
}

/**
 * Coordinates automatic fullscreen presentation of question media:
 * - If the question has prompt audio, waits until audio completes (`handleAfterAudio`),
 *   then opens the fullscreen media player before raising the answer drawer.
 * - If the question has no prompt audio and `autoPlayAfterAudio` is enabled, derives
 *   automatic initial opening directly on entry before raising the answer drawer on close/finish.
 */
export function useStageMediaGate({
  questionId,
  media,
  hasPromptAudio,
  hasExistingAnswer,
  onStopPromptAudio,
  onProceedToAnswer,
}: UseStageMediaGateParams) {
  const [openQuestionId, setOpenQuestionId] = useState<string | null>(null);
  const [completedQuestionIds, setCompletedQuestionIds] = useState<Set<string>>(() => new Set());
  const [replaying, setReplaying] = useState(false);

  const shouldAutoOpenOnEntry = Boolean(
    media &&
      !hasPromptAudio &&
      !hasExistingAnswer &&
      media.autoPlayAfterAudio &&
      !completedQuestionIds.has(questionId),
  );

  const isMediaModalOpen =
    media !== null && (openQuestionId === questionId || shouldAutoOpenOnEntry);

  const handleAfterAudio = useCallback(() => {
    if (media && !hasExistingAnswer && !completedQuestionIds.has(questionId)) {
      setReplaying(false);
      setOpenQuestionId(questionId);
      return;
    }
    onProceedToAnswer();
  }, [completedQuestionIds, hasExistingAnswer, media, onProceedToAnswer, questionId]);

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
    if (!wasReplay) {
      onProceedToAnswer();
    }
  }, [onProceedToAnswer, questionId, replaying]);

  const handleReplayMedia = useCallback(() => {
    if (!media) return;
    onStopPromptAudio();
    setReplaying(true);
    setOpenQuestionId(questionId);
  }, [media, onStopPromptAudio, questionId]);

  return {
    isMediaModalOpen,
    handleAfterAudio,
    handleCompleteMedia,
    handleReplayMedia,
  };
}
