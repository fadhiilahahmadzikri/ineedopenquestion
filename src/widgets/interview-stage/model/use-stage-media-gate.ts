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
 * Coordinates the inline morphing flow around question reference media:
 * 1) Pre-warms media silently from question entry while bridging audio speaks.
 * 2) Reveals inline media beneath the lifted mascot (`handleAfterAudio` or immediate entry).
 * 3) If Beat-3 closing audio exists, advances on completion (`handleCompleteMedia` ->
 *    `onStartPostMediaAudio`), otherwise unlocks answer controls right beneath the media.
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
  const [dismissedQuestionIds, setDismissedQuestionIds] = useState<Set<string>>(() => new Set());
  const [completedQuestionIds, setCompletedQuestionIds] = useState<Set<string>>(() => new Set());
  const [completedPostMediaIds, setCompletedPostMediaIds] = useState<Set<string>>(() => new Set());
  const [replaying, setReplaying] = useState(false);

  const hasCompletedMedia = completedQuestionIds.has(questionId);
  const hasCompletedPostMedia = !hasPostMediaAudio || completedPostMediaIds.has(questionId);
  const isInlineDismissed = dismissedQuestionIds.has(questionId);

  const shouldPrewarmMedia = Boolean(media && !hasExistingAnswer && !hasCompletedMedia);

  const shouldAutoOpenOnEntry = Boolean(
    media &&
      !hasBridgingAudio &&
      !hasExistingAnswer &&
      media.autoPlayAfterAudio &&
      !hasCompletedMedia &&
      !isInlineDismissed,
  );

  const isInlineMediaOpen =
    media !== null && (openQuestionId === questionId || shouldAutoOpenOnEntry);

  const handleAfterAudio = useCallback(() => {
    if (media && !hasExistingAnswer && !hasCompletedMedia && media.autoPlayAfterAudio) {
      setReplaying(false);
      setDismissedQuestionIds((prev) => {
        if (!prev.has(questionId)) return prev;
        const next = new Set(prev);
        next.delete(questionId);
        return next;
      });
      setOpenQuestionId(questionId);
      return;
    }
    onProceedToAnswer();
  }, [hasCompletedMedia, hasExistingAnswer, media, onProceedToAnswer, questionId]);

  const handleHideInlineMedia = useCallback(() => {
    setOpenQuestionId(null);
    setReplaying(false);
    setDismissedQuestionIds((prev) => {
      if (prev.has(questionId)) return prev;
      const next = new Set(prev);
      next.add(questionId);
      return next;
    });
  }, [questionId]);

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

  const handleToggleInlineMedia = useCallback(() => {
    if (!media) return;
    if (isInlineMediaOpen) {
      handleHideInlineMedia();
      return;
    }
    onStopPromptAudio();
    setReplaying(true);
    setDismissedQuestionIds((prev) => {
      if (!prev.has(questionId)) return prev;
      const next = new Set(prev);
      next.delete(questionId);
      return next;
    });
    setOpenQuestionId(questionId);
  }, [handleHideInlineMedia, isInlineMediaOpen, media, onStopPromptAudio, questionId]);

  return {
    isInlineMediaOpen,
    shouldPrewarmMedia,
    hasCompletedMedia,
    hasCompletedPostMedia,
    handleAfterAudio,
    handleHideInlineMedia,
    handleCompleteMedia,
    handleAfterPostMediaAudio,
    markMediaFlowBypassed,
    handleToggleInlineMedia,
  };
}
