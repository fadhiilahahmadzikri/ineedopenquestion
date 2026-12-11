'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { validateQuestionAudioUrl } from '@/entities/interview';
import { generateQuestionAudioSrtClient } from '../api/interview.client';
import type { BuilderQuestion } from './builder';

export type QuestionBulkSrtStatus = 'idle' | 'processing' | 'done' | 'error';

interface UseBulkQuestionSrtOptions {
  interviewId?: string;
  locale?: 'id-ID' | 'en-US';
  questions: BuilderQuestion[];
  onQuestionsChange: (nextQuestions: BuilderQuestion[]) => void;
}

/**
 * Coordinates sequential bulk SRT transcription across audio-backed questions
 * at the form orchestration level so execution persists across section tab switches.
 */
export function useBulkQuestionSrt({
  interviewId,
  locale = 'id-ID',
  questions,
  onQuestionsChange,
}: UseBulkQuestionSrtOptions) {
  const [bulkStatusById, setBulkStatusById] = useState<Record<string, QuestionBulkSrtStatus>>({});
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<{ done: number; total: number } | null>(null);
  const [bulkSummary, setBulkSummary] = useState<string | null>(null);
  const cancelRef = useRef(false);
  const questionsRef = useRef(questions);
  const onChangeRef = useRef(onQuestionsChange);

  useEffect(() => {
    questionsRef.current = questions;
  }, [questions]);

  useEffect(() => {
    onChangeRef.current = onQuestionsChange;
  }, [onQuestionsChange]);

  const audioQuestions = useMemo(
    () => questions.filter((q) => Boolean(q.promptAudioUrl.trim())),
    [questions],
  );
  const missingSrtQuestions = useMemo(
    () => audioQuestions.filter((q) => !q.promptAudioSrt?.trim()),
    [audioQuestions],
  );
  const bulkTargets = useMemo(
    () => (missingSrtQuestions.length > 0 ? missingSrtQuestions : audioQuestions),
    [audioQuestions, missingSrtQuestions],
  );

  const runBulkSrt = useCallback(async () => {
    const targets = bulkTargets;
    if (targets.length === 0 || bulkRunning) return;

    cancelRef.current = false;
    setBulkRunning(true);
    setBulkSummary(null);
    setBulkProgress({ done: 0, total: targets.length });
    setBulkStatusById((prev) => {
      const next = { ...prev };
      for (const item of targets) next[item.id] = 'idle';
      return next;
    });

    let working = [...questionsRef.current];
    let okCount = 0;
    let failCount = 0;

    for (let i = 0; i < targets.length; i++) {
      if (cancelRef.current) break;
      const target = targets[i];
      if (!target) continue;

      setBulkStatusById((prev) => ({ ...prev, [target.id]: 'processing' }));
      const validUrl = validateQuestionAudioUrl(target.promptAudioUrl.trim());
      if (!validUrl.ok) {
        failCount += 1;
        setBulkStatusById((prev) => ({ ...prev, [target.id]: 'error' }));
        setBulkProgress({ done: i + 1, total: targets.length });
        continue;
      }

      try {
        const res = await generateQuestionAudioSrtClient({
          promptAudioUrl: validUrl.value,
          locale,
          promptHint: target.prompt.trim() || undefined,
          interviewId,
          questionId: target.id,
        });
        working = working.map((q) =>
          q.id === target.id
            ? {
                ...q,
                promptAudioSrt: res.srt,
                ...(res.cacheKey ? { promptAudioCacheKey: res.cacheKey } : {}),
              }
            : q,
        );
        onChangeRef.current([...working]);
        okCount += 1;
        setBulkStatusById((prev) => ({ ...prev, [target.id]: 'done' }));
      } catch {
        failCount += 1;
        setBulkStatusById((prev) => ({ ...prev, [target.id]: 'error' }));
      }

      setBulkProgress({ done: i + 1, total: targets.length });
    }

    const cancelled = cancelRef.current;
    setBulkRunning(false);
    setBulkProgress(null);
    setBulkSummary(
      cancelled
        ? `Dihentikan: ${okCount} SRT selesai, ${failCount} gagal.`
        : failCount === 0
          ? `Selesai: ${okCount} SRT audio berhasil dibuat berurutan.`
          : `Selesai dengan catatan: ${okCount} berhasil, ${failCount} gagal.`,
    );
  }, [bulkRunning, bulkTargets, interviewId, locale]);

  const cancelBulkSrt = useCallback(() => {
    cancelRef.current = true;
  }, []);

  return {
    audioCount: audioQuestions.length,
    missingSrtCount: missingSrtQuestions.length,
    bulkStatusById,
    bulkRunning,
    bulkProgress,
    bulkSummary,
    runBulkSrt,
    cancelBulkSrt,
  };
}
