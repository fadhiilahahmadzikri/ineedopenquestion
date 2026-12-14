import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { validateQuestionAudioUrl } from '@/entities/interview';
import { BULK_SRT_CONFIG } from '@/shared/config';
import { toast } from 'sonner';
import type { QuestionBulkSrtStatus } from './bulk-srt-utils';

export type { QuestionBulkSrtStatus };
import {
  checkQuestionAudioSrtFreshnessClient,
  generateQuestionAudioSrtClient,
  type QuestionSrtFreshnessResult,
} from '../api/interview.client';
import type { BuilderQuestion } from './builder';
import { buildQuestionSrtUpdatePatch } from './builder-srt-provenance';
import {
  classifyClientBulkSrtError,
  isAbortLikeError,
  sleepAbortable,
  type BulkSrtExecutionResult,
  type BulkSrtItemError,
  type BulkSrtRateLimitWaitState,
  type BulkSrtScope,
  type BulkSrtStopReason,
} from './bulk-srt-utils';

export interface BulkSrtProgressState {
  done: number;
  total: number;
  okCount: number;
  failCount: number;
  currentQuestionNumber: number | null;
  currentQuestionPrompt: string;
}

interface UseBulkQuestionSrtOptions {
  interviewId?: string;
  locale?: 'id-ID' | 'en-US';
  questions: BuilderQuestion[];
  onQuestionsChange: (nextQuestions: BuilderQuestion[]) => void;
}

/**
 * Coordinates sequential bulk SRT transcription across audio-backed questions with:
 * - Scope selection (smart changed/missing, user-selected, or all)
 * - Rate-limit countdown backoff & automatic retries per question
 * - Immediate stop on API quota exhaustion or invalid credentials, preserving partial completions
 */
export function useBulkQuestionSrt({
  interviewId,
  locale = 'id-ID',
  questions,
  onQuestionsChange,
}: UseBulkQuestionSrtOptions) {
  const [bulkStatusById, setBulkStatusById] = useState<Record<string, QuestionBulkSrtStatus>>({});
  const [bulkRunning, setBulkRunning] = useState(false);
  const [bulkProgress, setBulkProgress] = useState<BulkSrtProgressState | null>(null);
  const [rateLimitWait, setRateLimitWait] = useState<BulkSrtRateLimitWaitState | null>(null);
  const [stoppedResult, setStoppedResult] = useState<BulkSrtExecutionResult | null>(null);
  const [bulkSummary, setBulkSummary] = useState<string | null>(null);
  const [smartScanLoading, setSmartScanLoading] = useState(false);
  const [smartScanError, setSmartScanError] = useState<string | null>(null);
  const [smartScanResults, setSmartScanResults] = useState<
    Record<string, QuestionSrtFreshnessResult>
  >({});

  const cancelRef = useRef(false);
  const abortControllerRef = useRef<AbortController | null>(null);
  const questionsRef = useRef(questions);
  const onQuestionsChangeRef = useRef(onQuestionsChange);

  useEffect(() => {
    questionsRef.current = questions;
    onQuestionsChangeRef.current = onQuestionsChange;
  });

  const audioQuestions = useMemo(
    () => questions.filter((q) => Boolean(q.promptAudioUrl.trim())),
    [questions],
  );
  const missingSrtQuestions = useMemo(
    () => audioQuestions.filter((q) => !q.promptAudioSrt?.trim()),
    [audioQuestions],
  );

  const questionNumberById = useMemo(() => {
    const map = new Map<string, number>();
    questions.forEach((q, idx) => map.set(q.id, idx + 1));
    return map;
  }, [questions]);

  const scanSmartChanges = useCallback(async (): Promise<Record<
    string,
    QuestionSrtFreshnessResult
  > | null> => {
    const candidates = questionsRef.current.filter((q) => Boolean(q.promptAudioUrl.trim()));
    if (candidates.length === 0) {
      setSmartScanResults({});
      setSmartScanError(null);
      return {};
    }

    setSmartScanLoading(true);
    setSmartScanError(null);
    try {
      const payload = candidates.slice(0, BULK_SRT_CONFIG.SMART_CHECK_MAX_ITEMS).map((q) => ({
        questionId: q.id,
        promptAudioUrl: q.promptAudioUrl.trim(),
        hasSrt: Boolean(q.promptAudioSrt?.trim()),
        ...(q.promptAudioSrtSourceUrl ? { promptAudioSrtSourceUrl: q.promptAudioSrtSourceUrl } : {}),
        ...(q.promptAudioSrtAudioSha256
          ? { promptAudioSrtAudioSha256: q.promptAudioSrtAudioSha256 }
          : {}),
        ...(q.promptAudioSrtMeta ? { promptAudioSrtMeta: q.promptAudioSrtMeta } : {}),
      }));
      const res = await checkQuestionAudioSrtFreshnessClient(payload);
      const map: Record<string, QuestionSrtFreshnessResult> = {};
      for (const item of res.results) {
        map[item.questionId] = item;
      }
      setSmartScanResults(map);
      return map;
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Gagal memeriksa perubahan file audio.';
      setSmartScanError(message);
      return null;
    } finally {
      setSmartScanLoading(false);
    }
  }, []);

  const runBulkSrt = useCallback(
    async (options?: {
      scope?: BulkSrtScope;
      targetIds?: readonly string[];
    }) => {
      if (bulkRunning) return;

      const scope: BulkSrtScope = options?.scope ?? 'all';
      const currentAudio = questionsRef.current.filter((q) => Boolean(q.promptAudioUrl.trim()));
      if (currentAudio.length === 0) return;

      let targets = currentAudio;
      let skippedCount = 0;

      if (scope === 'selected') {
        const wanted = new Set(options?.targetIds ?? []);
        targets = currentAudio.filter((q) => wanted.has(q.id));
        if (targets.length === 0) return;
      } else if (scope === 'smart_changed') {
        const freshMap = await scanSmartChanges();
        if (!freshMap) {
          toast.error('Pemeriksaan audio pintar gagal dijalankan. Silakan coba lagi.');
          return;
        }
        targets = currentAudio.filter((q) => freshMap[q.id]?.needsRegen ?? !q.promptAudioSrt?.trim());
        skippedCount = currentAudio.length - targets.length;
        if (targets.length === 0) {
          const msg = `Semua ${currentAudio.length} audio sudah memiliki SRT yang sinkron.`;
          setBulkSummary(msg);
          setStoppedResult({
            reason: 'completed',
            totalTargets: 0,
            okCount: 0,
            failCount: 0,
            skippedCount,
            remainingCount: 0,
            stoppedAtQuestionNumber: null,
            message: msg,
            itemErrors: [],
          });
          toast.success(msg);
          return;
        }
      }

      const abortController = new AbortController();
      abortControllerRef.current = abortController;
      cancelRef.current = false;

      setBulkRunning(true);
      setBulkSummary(null);
      setStoppedResult(null);
      setRateLimitWait(null);
      setBulkProgress({
        done: 0,
        total: targets.length,
        okCount: 0,
        failCount: 0,
        currentQuestionNumber: questionNumberById.get(targets[0]?.id ?? '') ?? null,
        currentQuestionPrompt: targets[0]?.prompt ?? '',
      });
      setBulkStatusById((prev) => {
        const next = { ...prev };
        for (const item of targets) next[item.id] = 'idle';
        return next;
      });

      let working = [...questionsRef.current];
      let okCount = 0;
      let failCount = 0;
      let stopReason: BulkSrtStopReason = 'completed';
      let stoppedAtQuestionNumber: number | null = null;
      let stopMessageOverride: string | null = null;
      let prevWasCacheHit = true;
      const itemErrors: BulkSrtItemError[] = [];

      for (let i = 0; i < targets.length; i += 1) {
        if (cancelRef.current || abortController.signal.aborted) {
          stopReason = 'cancelled';
          break;
        }
        const target = targets[i];
        if (!target) continue;
        const qNumber = questionNumberById.get(target.id) ?? i + 1;

        setBulkProgress({
          done: i,
          total: targets.length,
          okCount,
          failCount,
          currentQuestionNumber: qNumber,
          currentQuestionPrompt: target.prompt,
        });
        setBulkStatusById((prev) => ({ ...prev, [target.id]: 'processing' }));

        if (i > 0 && !prevWasCacheHit) {
          try {
            await sleepAbortable(BULK_SRT_CONFIG.PACING_DELAY_MS, abortController.signal);
          } catch {
            stopReason = 'cancelled';
            break;
          }
        }

        const validUrl = validateQuestionAudioUrl(target.promptAudioUrl.trim());
        if (!validUrl.ok) {
          failCount += 1;
          itemErrors.push({
            questionId: target.id,
            questionNumber: qNumber,
            message: validUrl.error.message,
          });
          setBulkStatusById((prev) => ({ ...prev, [target.id]: 'error' }));
          setBulkProgress({
            done: i + 1,
            total: targets.length,
            okCount,
            failCount,
            currentQuestionNumber: qNumber,
            currentQuestionPrompt: target.prompt,
          });
          continue;
        }

        let itemSucceeded = false;
        let haltedQueue = false;

        for (
          let attempt = 1;
          attempt <= 1 + BULK_SRT_CONFIG.MAX_RATE_LIMIT_RETRIES_PER_ITEM;
          attempt += 1
        ) {
          if (cancelRef.current || abortController.signal.aborted) {
            stopReason = 'cancelled';
            haltedQueue = true;
            break;
          }

          try {
            const res = await generateQuestionAudioSrtClient(
              {
                promptAudioUrl: validUrl.value,
                locale,
                promptHint: target.prompt.trim() || undefined,
                interviewId,
                questionId: target.id,
              },
              abortController.signal,
            );
            prevWasCacheHit = Boolean(res.cacheHit);
            working = working.map((q) =>
              q.id === target.id
                ? {
                    ...q,
                    ...buildQuestionSrtUpdatePatch({
                      srt: res.srt,
                      cacheKey: res.cacheKey,
                      sourceUrl: res.sourceUrl ?? validUrl.value,
                      audioSha256: res.audioSha256,
                      srtMeta: res.srtMeta,
                    }),
                  }
                : q,
            );
            onQuestionsChangeRef.current(working);
            okCount += 1;
            itemSucceeded = true;
            setRateLimitWait(null);
            setBulkStatusById((prev) => ({ ...prev, [target.id]: 'done' }));
            break;
          } catch (error) {
            if (isAbortLikeError(error) || cancelRef.current) {
              stopReason = 'cancelled';
              haltedQueue = true;
              break;
            }

            const classified = classifyClientBulkSrtError(error);

            if (classified.kind === 'quota_exhausted' || classified.kind === 'auth_invalid') {
              const remainingCount = targets.length - i;
              stopReason = classified.kind;
              stoppedAtQuestionNumber = qNumber;
              stopMessageOverride =
                classified.kind === 'quota_exhausted'
                  ? `Dihentikan di Pertanyaan #${qNumber} karena kuota API Groq habis. ${okCount} SRT yang sudah berhasil tetap tersimpan, ${remainingCount} sisanya dibiarkan belum diproses.`
                  : `Dihentikan di Pertanyaan #${qNumber} karena autentikasi/konfigurasi API tidak valid. ${okCount} SRT sebelumnya tetap tersimpan.`;
              itemErrors.push({
                questionId: target.id,
                questionNumber: qNumber,
                message: classified.message,
              });
              failCount += 1;
              setBulkStatusById((prev) => ({ ...prev, [target.id]: 'error' }));
              haltedQueue = true;
              break;
            }

            if (classified.kind === 'rate_limit') {
              prevWasCacheHit = false;
              if (attempt <= BULK_SRT_CONFIG.MAX_RATE_LIMIT_RETRIES_PER_ITEM) {
                for (let sec = classified.waitSec; sec > 0; sec -= 1) {
                  if (cancelRef.current || abortController.signal.aborted) {
                    stopReason = 'cancelled';
                    haltedQueue = true;
                    break;
                  }
                  setRateLimitWait({
                    questionId: target.id,
                    questionNumber: qNumber,
                    attempt,
                    maxAttempts: BULK_SRT_CONFIG.MAX_RATE_LIMIT_RETRIES_PER_ITEM,
                    remainingSec: sec,
                    reasonMessage: classified.message,
                  });
                  try {
                    await sleepAbortable(1000, abortController.signal);
                  } catch {
                    stopReason = 'cancelled';
                    haltedQueue = true;
                    break;
                  }
                }
                setRateLimitWait(null);
                if (haltedQueue) break;
                continue;
              }

              const remainingCount = targets.length - i;
              stopReason = 'rate_limit_exhausted';
              stoppedAtQuestionNumber = qNumber;
              stopMessageOverride = `Dihentikan di Pertanyaan #${qNumber} setelah ${BULK_SRT_CONFIG.MAX_RATE_LIMIT_RETRIES_PER_ITEM} kali jeda rate limit. ${okCount} SRT tersimpan, ${remainingCount} sisanya belum diproses.`;
              itemErrors.push({
                questionId: target.id,
                questionNumber: qNumber,
                message: classified.message,
              });
              failCount += 1;
              setBulkStatusById((prev) => ({ ...prev, [target.id]: 'error' }));
              haltedQueue = true;
              break;
            }

            failCount += 1;
            itemErrors.push({
              questionId: target.id,
              questionNumber: qNumber,
              message: classified.message,
            });
            setBulkStatusById((prev) => ({ ...prev, [target.id]: 'error' }));
            break;
          }
        }

        setBulkProgress({
          done: itemSucceeded ? i + 1 : i,
          total: targets.length,
          okCount,
          failCount,
          currentQuestionNumber: qNumber,
          currentQuestionPrompt: target.prompt,
        });

        if (haltedQueue) {
          break;
        }
      }

      setRateLimitWait(null);
      setBulkRunning(false);
      abortControllerRef.current = null;

      const remainingCount = Math.max(0, targets.length - okCount - failCount);
      const finalMessage =
        stopMessageOverride ??
        (stopReason === 'cancelled'
          ? `Dihentikan pengguna: ${okCount} SRT tersimpan, ${failCount} gagal, ${remainingCount} belum diproses.`
          : failCount === 0
            ? `Selesai: ${okCount} SRT audio berhasil dibuat berurutan.`
            : `Selesai dengan catatan: ${okCount} berhasil, ${failCount} gagal per item.`);

      setBulkSummary(finalMessage);
      setStoppedResult({
        reason: stopReason,
        totalTargets: targets.length,
        okCount,
        failCount,
        skippedCount,
        remainingCount,
        stoppedAtQuestionNumber,
        message: finalMessage,
        itemErrors,
      });

      if (stopReason === 'quota_exhausted' || stopReason === 'auth_invalid' || stopReason === 'rate_limit_exhausted') {
        toast.error(finalMessage);
      } else if (stopReason === 'completed' && failCount === 0) {
        toast.success(finalMessage);
      } else {
        toast.warning(finalMessage);
      }
    },
    [bulkRunning, interviewId, locale, questionNumberById, scanSmartChanges],
  );

  const cancelBulkSrt = useCallback(() => {
    cancelRef.current = true;
    setRateLimitWait(null);
    abortControllerRef.current?.abort();
  }, []);

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort();
    };
  }, []);

  return {
    audioQuestions,
    audioCount: audioQuestions.length,
    missingSrtCount: missingSrtQuestions.length,
    bulkStatusById,
    bulkRunning,
    bulkProgress,
    rateLimitWait,
    stoppedResult,
    bulkSummary,
    smartScanLoading,
    smartScanError,
    smartScanResults,
    scanSmartChanges,
    runBulkSrt,
    cancelBulkSrt,
  };
}
