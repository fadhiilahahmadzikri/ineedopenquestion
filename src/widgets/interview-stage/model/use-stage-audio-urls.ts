'use client';

import { useEffect, useMemo, useState } from 'react';
import type { ActiveAnswerRecord } from '@/entities/answer';
import { getOutboxAnswerAudioBlob } from '@/features/submit-answer';
import { API_ROUTES } from '@/shared/config';
import type { PendingDraft } from './types';

export function useStageAudioUrls(
  sessionId: string,
  draft: PendingDraft | null,
  existingAnswer: ActiveAnswerRecord | null,
) {
  const [outboxAudio, setOutboxAudio] = useState<{ answerId: string; url: string } | null>(null);

  const draftBlob = draft?.blob ?? null;
  const draftAudioSrc = useMemo(
    () => (draftBlob ? URL.createObjectURL(draftBlob) : null),
    [draftBlob],
  );

  useEffect(() => {
    if (!draftAudioSrc) return undefined;
    return () => {
      URL.revokeObjectURL(draftAudioSrc);
    };
  }, [draftAudioSrc]);

  // Prefer local outbox blob if still offline/uploading; fall back to authenticated session stream.
  useEffect(() => {
    if (!existingAnswer) return undefined;

    const targetAnswerId = existingAnswer.id;
    let active = true;
    let objectUrl: string | null = null;

    void getOutboxAnswerAudioBlob(sessionId, targetAnswerId).then((blob) => {
      if (!active || !blob) return;
      objectUrl = URL.createObjectURL(blob);
      setOutboxAudio({ answerId: targetAnswerId, url: objectUrl });
    });

    return () => {
      active = false;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [existingAnswer, sessionId]);

  const savedAudioSrc = existingAnswer
    ? outboxAudio?.answerId === existingAnswer.id
      ? outboxAudio.url
      : existingAnswer.audioPath
        ? API_ROUTES.SESSION_ANSWER_AUDIO(sessionId, existingAnswer.id)
        : null
    : null;

  return { draftAudioSrc, savedAudioSrc };
}
