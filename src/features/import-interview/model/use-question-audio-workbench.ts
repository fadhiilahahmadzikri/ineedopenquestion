'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  QUESTION_AUDIO_CAPTURE_CONFIG,
  type QuestionAudioExportFormat,
  type QuestionAudioVadEngineId,
} from '@/shared/config';
import {
  createWebAudioBufferFromTrack,
  getAudioContextConstructor,
} from '@/shared/lib/voice';
import { preprocessQuestionAudioClient } from '../api/interview.client';
import {
  QuestionAudioPreprocessService,
  type PreprocessedAudioSnapshot,
} from './question-audio-preprocess.service';

export type WorkbenchActivityStage = 'idle' | 'analyzing' | 'ready' | 'exporting' | 'error';

interface UseQuestionAudioWorkbenchOptions {
  questionId: string;
  interviewId?: string;
  onSendFileToDrive: (file: File) => Promise<void>;
}

/**
 * Manages post-capture audio parsing, Silero/spectral VAD auto-trimming, middle range cuts,
 * Web Audio range preview playback, multi-format downloads, and Drive export preparation.
 */
export function useQuestionAudioWorkbench({
  questionId,
  interviewId,
  onSendFileToDrive,
}: UseQuestionAudioWorkbenchOptions) {
  const service = useMemo(
    () =>
      new QuestionAudioPreprocessService({
        preprocess: preprocessQuestionAudioClient,
      }),
    [],
  );

  const [vadEngine, setVadEngine] = useState<QuestionAudioVadEngineId>(
    QUESTION_AUDIO_CAPTURE_CONFIG.DEFAULT_VAD_ENGINE,
  );
  const [exportFormat, setExportFormat] = useState<QuestionAudioExportFormat>(
    QUESTION_AUDIO_CAPTURE_CONFIG.DEFAULT_DRIVE_FORMAT,
  );
  const [normalizeLoudness, setNormalizeLoudness] = useState(true);
  const [workbenchStage, setWorkbenchStage] = useState<WorkbenchActivityStage>('idle');
  const [workbenchError, setWorkbenchError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<PreprocessedAudioSnapshot | null>(null);
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewProgressSec, setPreviewProgressSec] = useState(0);

  const previewCtxRef = useRef<AudioContext | null>(null);
  const previewSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const previewRafRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const stopPreview = useCallback(() => {
    if (previewRafRef.current !== null) {
      cancelAnimationFrame(previewRafRef.current);
      previewRafRef.current = null;
    }
    if (previewSourceRef.current) {
      try {
        previewSourceRef.current.onended = null;
        previewSourceRef.current.stop();
        previewSourceRef.current.disconnect();
      } catch {
        // Source already halted.
      }
      previewSourceRef.current = null;
    }
    if (previewCtxRef.current && previewCtxRef.current.state !== 'closed') {
      void previewCtxRef.current.close().catch(() => {});
    }
    previewCtxRef.current = null;
    setPreviewPlaying(false);
    setPreviewProgressSec(0);
  }, []);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      stopPreview();
    };
  }, [stopPreview]);

  const analyzeCapturedBlob = useCallback(
    async (blob: Blob) => {
      stopPreview();
      setWorkbenchStage('analyzing');
      setWorkbenchError(null);
      try {
        const nextSnapshot = await service.analyzeBlob({
          blob,
          questionId,
          vadEngine,
        });
        setSnapshot(nextSnapshot);
        setWorkbenchStage('ready');
      } catch (err) {
        setWorkbenchStage('error');
        setWorkbenchError(
          err instanceof Error ? err.message : 'Gagal menganalisis audio hasil rekaman.',
        );
      }
    },
    [questionId, service, stopPreview, vadEngine],
  );

  const togglePreviewPlayback = useCallback(() => {
    if (previewPlaying) {
      stopPreview();
      return;
    }
    if (!snapshot) return;

    const Ctor = getAudioContextConstructor();
    if (!Ctor) {
      toast.error('Browser tidak mendukung pratinjau audio Web Audio.');
      return;
    }

    const previewTrack = service.buildPreviewTrack(snapshot);
    const ctx = new Ctor();
    const audioBuffer = createWebAudioBufferFromTrack(ctx, previewTrack);
    const src = ctx.createBufferSource();
    src.buffer = audioBuffer;
    src.connect(ctx.destination);

    previewCtxRef.current = ctx;
    previewSourceRef.current = src;
    setPreviewPlaying(true);

    const startTime = ctx.currentTime;
    const totalDur = previewTrack.durationSec;

    src.onended = () => stopPreview();

    const updateProgress = () => {
      if (!previewCtxRef.current || !previewSourceRef.current) return;
      const elapsed = Math.min(totalDur, Math.max(0, ctx.currentTime - startTime));
      setPreviewProgressSec(elapsed);
      previewRafRef.current = requestAnimationFrame(updateProgress);
    };

    src.start(0);
    previewRafRef.current = requestAnimationFrame(updateProgress);
  }, [previewPlaying, service, snapshot, stopPreview]);

  const setTrimBounds = useCallback(
    (nextStart: number, nextEnd: number) => {
      stopPreview();
      setSnapshot((prev) => (prev ? service.setManualTrimBounds(prev, nextStart, nextEnd) : prev));
    },
    [service, stopPreview],
  );

  const rerunAutoCut = useCallback(
    async (overrideEngine?: QuestionAudioVadEngineId) => {
      if (!snapshot) return;
      stopPreview();
      const targetEngine = overrideEngine ?? vadEngine;
      if (overrideEngine) setVadEngine(overrideEngine);
      setWorkbenchStage('analyzing');
      setWorkbenchError(null);
      try {
        const updated = await service.rerunVadOnWorkingTrack(snapshot, targetEngine);
        setSnapshot(updated);
        setWorkbenchStage('ready');
      } catch (err) {
        setWorkbenchStage('error');
        setWorkbenchError(err instanceof Error ? err.message : 'Gagal menjalankan auto-cut VAD.');
      }
    },
    [service, snapshot, stopPreview, vadEngine],
  );

  const cutMiddleRange = useCallback(
    (cutStartSec: number, cutEndSec: number) => {
      stopPreview();
      setSnapshot((prev) =>
        prev ? service.applyMiddleCut(prev, cutStartSec, cutEndSec) : prev,
      );
    },
    [service, stopPreview],
  );

  const resetToOriginalTrack = useCallback(() => {
    stopPreview();
    setSnapshot((prev) => (prev ? service.resetWorkingTrack(prev) : prev));
  }, [service, stopPreview]);

  const exportForDownload = useCallback(
    async (targetFormat?: QuestionAudioExportFormat) => {
      if (!snapshot) return;
      stopPreview();
      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      const formatToUse = targetFormat ?? exportFormat;
      setWorkbenchStage('exporting');
      setWorkbenchError(null);
      try {
        const { file } = await service.prepareExportFile({
          snapshot,
          questionId,
          interviewId,
          format: formatToUse,
          normalizeLoudness,
          disposition: 'attachment',
          signal: controller.signal,
        });
        const href = URL.createObjectURL(file);
        const anchor = document.createElement('a');
        anchor.href = href;
        anchor.download = file.name;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(href), 2000);
        setWorkbenchStage('ready');
        toast.success(`Mengunduh ${file.name}.`);
      } catch (err) {
        if (controller.signal.aborted) return;
        setWorkbenchStage('error');
        setWorkbenchError(err instanceof Error ? err.message : 'Gagal mengunduh file audio.');
      }
    },
    [exportFormat, interviewId, normalizeLoudness, questionId, service, snapshot, stopPreview],
  );

  const sendPreparedToDrive = useCallback(async () => {
    if (!snapshot) return;
    stopPreview();
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setWorkbenchStage('exporting');
    setWorkbenchError(null);
    try {
      const formatForDrive =
        exportFormat === 'wav' && snapshot.workingTrack.durationSec > 18
          ? QUESTION_AUDIO_CAPTURE_CONFIG.DEFAULT_DRIVE_FORMAT
          : exportFormat;
      const { file } = await service.prepareExportFile({
        snapshot,
        questionId,
        interviewId,
        format: formatForDrive,
        normalizeLoudness,
        disposition: 'inline',
        signal: controller.signal,
      });
      setWorkbenchStage('ready');
      await onSendFileToDrive(file);
    } catch (err) {
      if (controller.signal.aborted) return;
      setWorkbenchStage('error');
      setWorkbenchError(
        err instanceof Error ? err.message : 'Gagal menyiapkan audio sebelum diunggah ke Drive.',
      );
    }
  }, [
    exportFormat,
    interviewId,
    normalizeLoudness,
    onSendFileToDrive,
    questionId,
    service,
    snapshot,
    stopPreview,
  ]);

  const dismissWorkbench = useCallback(() => {
    abortRef.current?.abort();
    stopPreview();
    setSnapshot(null);
    setWorkbenchError(null);
    setWorkbenchStage('idle');
  }, [stopPreview]);

  return {
    vadEngine,
    exportFormat,
    setExportFormat,
    normalizeLoudness,
    setNormalizeLoudness,
    workbenchStage,
    workbenchError,
    snapshot,
    previewPlaying,
    previewProgressSec,
    analyzeCapturedBlob,
    stopPreview,
    togglePreviewPlayback,
    setTrimBounds,
    rerunAutoCut,
    cutMiddleRange,
    resetToOriginalTrack,
    exportForDownload,
    sendPreparedToDrive,
    dismissWorkbench,
  };
}
