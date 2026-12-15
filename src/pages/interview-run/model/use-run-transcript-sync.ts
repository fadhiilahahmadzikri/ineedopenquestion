'use client';

import { useEffect, type Dispatch, type SetStateAction } from 'react';
import type { ActiveAnswerRecord } from '@/entities/answer';
import { fetchSessionSnapshotAnswersClient } from '@/features/submit-answer';
import { REVIEW_POLL_INTERVAL_MS } from '@/shared/config';

interface UseRunTranscriptSyncParams {
  sessionId: string;
  outboxPendingCount: number;
  answers: ActiveAnswerRecord[];
  setAnswers: Dispatch<SetStateAction<ActiveAnswerRecord[]>>;
}

/**
 * Guards against premature tab closure and polls updated server transcripts
 * while background audio transcription jobs are still settling.
 */
export function useRunTranscriptSync({
  sessionId,
  outboxPendingCount,
  answers,
  setAnswers,
}: UseRunTranscriptSyncParams): void {
  const pendingTranscriptCount = answers.filter(
    (a) => a.transcriptStatus === 'pending',
  ).length;
  const hasPendingTranscript = outboxPendingCount === 0 && pendingTranscriptCount > 0;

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
  }, [hasPendingTranscript, sessionId, setAnswers]);
}
