'use client';

import { useCallback, useEffect, useRef } from 'react';
import { useMachine } from '@xstate/react';
import { AUDIO_MIN_DURATION_MS } from '@/shared/config';
import {
  detectCapabilities,
  queryMicPermission,
  VoiceCaptureSession,
  type CaptureResult,
  type LiveChunkTranscribeFn,
} from '@/shared/lib/voice';
import { recordMachine } from './record.machine';
import type { RecordedDraft } from './types';

export function useRecordAnswer(options: {
  locale: string;
  maxAnswerSeconds: number;
  onCaptured: (draft: RecordedDraft) => void;
  transcribeLiveChunk?: LiveChunkTranscribeFn;
}) {
  const [state, send] = useMachine(recordMachine);
  const captureRef = useRef<VoiceCaptureSession | null>(null);
  const answerIdRef = useRef<string>('');
  const onCapturedRef = useRef(options.onCaptured);
  const transcribeLiveRef = useRef(options.transcribeLiveChunk);

  useEffect(() => {
    onCapturedRef.current = options.onCaptured;
    transcribeLiveRef.current = options.transcribeLiveChunk;
  });

  const finalizeCaptureResult = useCallback(
    (result: CaptureResult) => {
      if (result.durationMs < AUDIO_MIN_DURATION_MS) {
        send({ type: 'TOO_SHORT' });
        return;
      }
      const draft: RecordedDraft = {
        answerId: answerIdRef.current || crypto.randomUUID(),
        blob: result.audio,
        mime: result.mime,
        durationMs: result.durationMs,
        browserTranscript: result.browserTranscript,
        transcriptSource: result.transcriptSource,
        confidence: result.confidence,
        strategy: result.strategy,
        degraded: result.degraded,
      };
      send({ type: 'RECORD_DONE', draft });
      onCapturedRef.current(draft);
    },
    [send],
  );

  const startCapture = useCallback(async () => {
    answerIdRef.current = crypto.randomUUID();
    const session = new VoiceCaptureSession(options.locale, options.maxAnswerSeconds, {
      onLevels: (bars) => send({ type: 'LEVELS', bars }),
      onCaption: (text) => send({ type: 'CAPTION', text }),
      onElapsed: (elapsedMs) => send({ type: 'ELAPSED', elapsedMs }),
      onSilenceHint: () => send({ type: 'SILENCE_HINT' }),
      onDegrade: (reason) => send({ type: 'DEGRADED', reason }),
      onAutoStop: (result) => {
        captureRef.current = null;
        finalizeCaptureResult(result);
      },
      transcribeLiveChunk: transcribeLiveRef.current,
    });

    captureRef.current = session;
    const res = await session.start();
    if (!res.ok) {
      captureRef.current = null;
      send({ type: 'STREAM_FAILED', reason: res.reason });
      return;
    }
    send({ type: 'STREAM_GRANTED', strategy: res.strategy });
  }, [finalizeCaptureResult, options.locale, options.maxAnswerSeconds, send]);

  const tapMic = useCallback(async () => {
    send({ type: 'TAP_MIC' });
    const caps = detectCapabilities();
    const permission = await queryMicPermission();
    send({
      type: 'PERM_RESOLVED',
      permission,
      inAppBrowser: caps.inAppBrowser,
    });
    if (!caps.inAppBrowser && permission === 'granted') {
      await startCapture();
    }
  }, [send, startCapture]);

  const allowMic = useCallback(async () => {
    send({ type: 'ALLOW_MIC' });
    await startCapture();
  }, [send, startCapture]);

  const finishAnswer = useCallback(async () => {
    const active = captureRef.current;
    if (!active) return;
    captureRef.current = null;
    send({ type: 'FINISH' });
    const result = await active.stop(false);
    finalizeCaptureResult(result);
  }, [finalizeCaptureResult, send]);

  const cancelAnswer = useCallback(() => {
    const active = captureRef.current;
    captureRef.current = null;
    if (active) active.cancel();
    send({ type: 'CANCEL' });
  }, [send]);

  const resetRecord = useCallback(() => {
    const active = captureRef.current;
    captureRef.current = null;
    if (active) active.cancel();
    send({ type: 'RESET' });
  }, [send]);

  // Re-check microphone permission automatically when returning from browser settings
  useEffect(() => {
    if (!state.matches('blocked') || state.context.errorReason !== 'denied') return;
    const onVisibility = async () => {
      if (document.visibilityState !== 'visible') return;
      const perm = await queryMicPermission();
      if (perm === 'granted') {
        send({ type: 'RESET' });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [send, state]);

  useEffect(() => {
    return () => {
      if (captureRef.current) {
        captureRef.current.cancel();
        captureRef.current = null;
      }
    };
  }, []);

  return {
    state,
    tapMic,
    allowMic,
    finishAnswer,
    cancelAnswer,
    resetRecord,
  };
}
