'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  QUESTION_AUDIO_CAPTURE_CONFIG,
  SOUND_STUDIO_LIMITS,
  type QuestionAudioExportFormat,
  type QuestionAudioVadEngineId,
  type QuestionAudioVadMode,
} from '@/shared/config';
import { computeTotalKeptDuration, estimateAudioOutputBytes } from '@/shared/lib/voice';
import { preprocessQuestionAudioClient } from '../api/interview.client';
import {
  QuestionAudioPreprocessService,
  type PreprocessedAudioSnapshot,
} from './question-audio-preprocess.service';
import { saveSoundStudioTake } from './sound-studio-history';
import { useSoundStudioPlaybackAndHistory } from './use-sound-studio-playback-history';

export type WorkbenchActivityStage = 'idle' | 'analyzing' | 'ready' | 'exporting' | 'error';

interface UseQuestionAudioWorkbenchOptions {
  questionId: string;
  interviewId?: string;
  onSendFileToDrive: (file: File) => Promise<void>;
}

/**
 * Manages post-capture audio parsing, Silero/spectral VAD auto-trimming, multi-region splitting,
 * export format preparation, and coordination with playback/history controls.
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
  const [vadMode, setVadMode] = useState<QuestionAudioVadMode>('span');
  const [exportFormat, setExportFormat] = useState<QuestionAudioExportFormat>(
    QUESTION_AUDIO_CAPTURE_CONFIG.DEFAULT_DRIVE_FORMAT,
  );
  const [normalizeLoudness, setNormalizeLoudness] = useState(true);
  const [bitrateKbps, setBitrateKbps] = useState<number>(
    SOUND_STUDIO_LIMITS.DEFAULT_MP3_BITRATE_KBPS,
  );
  const [channelCount, setChannelCount] = useState<1 | 2>(
    SOUND_STUDIO_LIMITS.DEFAULT_CHANNEL_COUNT,
  );
  const [gainScale, setGainScale] = useState<number>(SOUND_STUDIO_LIMITS.DEFAULT_GAIN_SCALE);
  const [soundCuesEnabled, setSoundCuesEnabled] = useState(false);

  const [workbenchStage, setWorkbenchStage] = useState<WorkbenchActivityStage>('idle');
  const [workbenchError, setWorkbenchError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<PreprocessedAudioSnapshot | null>(null);
  const [cursorSec, setCursorSec] = useState(0);

  const abortRef = useRef<AbortController | null>(null);
  const media = useSoundStudioPlaybackAndHistory(soundCuesEnabled);
  const {
    playCue,
    stopPreview,
    startPlaybackFrom,
    resetViewport,
    refreshHistory,
    loadTakeBlobOrNotify,
  } = media;

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const analyzeCapturedBlob = useCallback(
    async (
      blob: Blob,
      options?: { saveToHistory?: boolean; sourceMode?: 'tab' | 'mic' | 'file'; title?: string },
    ) => {
      stopPreview();
      setWorkbenchStage('analyzing');
      setWorkbenchError(null);
      try {
        const nextSnapshot = await service.analyzeBlob({
          blob,
          questionId,
          vadEngine,
          vadMode,
        });
        setSnapshot(nextSnapshot);
        resetViewport(nextSnapshot.workingTrack.durationSec);
        setCursorSec(nextSnapshot.trimStartSec);
        setWorkbenchStage('ready');

        if (options?.saveToHistory) {
          await saveSoundStudioTake({
            questionId,
            title: options.title ?? `Take ${questionId}`,
            sourceMode: options.sourceMode ?? 'tab',
            durationSec: nextSnapshot.rawTrack.durationSec,
            blob,
          });
          await refreshHistory();
          playCue('saved');
        }
      } catch (err) {
        setWorkbenchStage('error');
        setWorkbenchError(
          err instanceof Error ? err.message : 'Gagal menganalisis audio hasil rekaman.',
        );
        playCue('error');
      }
    },
    [playCue, questionId, refreshHistory, resetViewport, service, stopPreview, vadEngine, vadMode],
  );

  const togglePreviewPlayback = useCallback(() => {
    if (media.previewPlaying) {
      stopPreview();
      return;
    }
    if (!snapshot) return;
    startPlaybackFrom(service.buildPreviewTrack(snapshot, gainScale), 0);
  }, [gainScale, media.previewPlaying, service, snapshot, startPlaybackFrom, stopPreview]);

  const seekAndPlay = useCallback(
    (rawSec: number) => {
      if (!snapshot) return;
      const clamped = Math.max(0, Math.min(snapshot.workingTrack.durationSec, rawSec));
      setCursorSec(clamped);
      const active =
        snapshot.regions.find((r) => r.id === snapshot.activeRegionId) ?? snapshot.regions[0];
      if (!active || clamped < active.startSec || clamped > active.endSec) return;
      const offsetBeforeActive = snapshot.regions
        .filter((r) => r.startSec < active.startSec)
        .reduce((acc, r) => acc + Math.max(0, r.endSec - r.startSec), 0);
      startPlaybackFrom(
        service.buildPreviewTrack(snapshot, gainScale),
        offsetBeforeActive + (clamped - active.startSec),
      );
    },
    [gainScale, service, snapshot, startPlaybackFrom],
  );

  const setTrimBounds = useCallback(
    (nextStart: number, nextEnd: number) => {
      stopPreview();
      setSnapshot((prev) => (prev ? service.setManualTrimBounds(prev, nextStart, nextEnd) : prev));
    },
    [service, stopPreview],
  );

  const updateRegionEdge = useCallback(
    (regionId: string, edge: 'start' | 'end', nextSec: number) => {
      stopPreview();
      setSnapshot((prev) => (prev ? service.updateRegionEdge(prev, regionId, edge, nextSec) : prev));
    },
    [service, stopPreview],
  );

  const shiftRegion = useCallback(
    (regionId: string, deltaSec: number) => {
      stopPreview();
      setSnapshot((prev) => (prev ? service.shiftRegion(prev, regionId, deltaSec) : prev));
    },
    [service, stopPreview],
  );

  const selectRegion = useCallback(
    (regionId: string) => {
      setSnapshot((prev) => (prev ? service.selectRegion(prev, regionId) : prev));
    },
    [service],
  );

  const splitAtCursor = useCallback(() => {
    stopPreview();
    setSnapshot((prev) => (prev ? service.splitAtCursor(prev, cursorSec) : prev));
  }, [cursorSec, service, stopPreview]);

  const removeActiveRegion = useCallback(() => {
    stopPreview();
    setSnapshot((prev) => (prev ? service.removeRegion(prev, prev.activeRegionId) : prev));
  }, [service, stopPreview]);

  const rerunAutoCut = useCallback(
    async (overrideEngine?: QuestionAudioVadEngineId, overrideMode?: QuestionAudioVadMode) => {
      if (!snapshot) return;
      stopPreview();
      const targetEngine = overrideEngine ?? vadEngine;
      const targetMode = overrideMode ?? vadMode;
      if (overrideEngine) setVadEngine(overrideEngine);
      if (overrideMode) setVadMode(overrideMode);
      setWorkbenchStage('analyzing');
      setWorkbenchError(null);
      try {
        const updated = await service.rerunVadOnWorkingTrack(snapshot, targetEngine, targetMode);
        setSnapshot(updated);
        setCursorSec(updated.trimStartSec);
        setWorkbenchStage('ready');
      } catch (err) {
        setWorkbenchStage('error');
        setWorkbenchError(err instanceof Error ? err.message : 'Gagal menjalankan auto-cut VAD.');
      }
    },
    [service, snapshot, stopPreview, vadEngine, vadMode],
  );

  const cutMiddleRange = useCallback(
    (cutStartSec: number, cutEndSec: number) => {
      stopPreview();
      setSnapshot((prev) => {
        if (!prev) return prev;
        const next = service.applyMiddleCut(prev, cutStartSec, cutEndSec);
        resetViewport(next.workingTrack.durationSec);
        return next;
      });
    },
    [resetViewport, service, stopPreview],
  );

  const resetToOriginalTrack = useCallback(() => {
    stopPreview();
    setSnapshot((prev) => {
      if (!prev) return prev;
      const next = service.resetWorkingTrack(prev);
      resetViewport(next.workingTrack.durationSec);
      setCursorSec(0);
      return next;
    });
  }, [resetViewport, service, stopPreview]);

  const loadHistoryTake = useCallback(
    async (id: string) => {
      const blob = await loadTakeBlobOrNotify(id);
      if (blob) await analyzeCapturedBlob(blob, { saveToHistory: false });
    },
    [analyzeCapturedBlob, loadTakeBlobOrNotify],
  );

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
          bitrateKbps,
          channelCount,
          gainLinear: gainScale,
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
    [
      bitrateKbps,
      channelCount,
      exportFormat,
      gainScale,
      interviewId,
      normalizeLoudness,
      questionId,
      service,
      snapshot,
      stopPreview,
    ],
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
      const keptSec = computeTotalKeptDuration(snapshot.regions);
      const formatForDrive =
        (exportFormat === 'wav' || exportFormat === 'flac') && keptSec > 18
          ? QUESTION_AUDIO_CAPTURE_CONFIG.DEFAULT_DRIVE_FORMAT
          : exportFormat;
      const { file } = await service.prepareExportFile({
        snapshot,
        questionId,
        interviewId,
        format: formatForDrive,
        normalizeLoudness,
        bitrateKbps,
        channelCount,
        gainLinear: gainScale,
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
    bitrateKbps,
    channelCount,
    exportFormat,
    gainScale,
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
    resetViewport(0);
    setCursorSec(0);
    setWorkbenchError(null);
    setWorkbenchStage('idle');
  }, [resetViewport, stopPreview]);

  const keptDurationSec = snapshot ? computeTotalKeptDuration(snapshot.regions) : 0;
  const estimatedBytes = snapshot
    ? estimateAudioOutputBytes({
        format: exportFormat,
        durationSec: keptDurationSec,
        sampleRate: snapshot.workingTrack.sampleRate,
        channelCount,
        bitrateKbps,
      })
    : 0;

  return {
    vadEngine,
    vadMode,
    exportFormat,
    setExportFormat,
    normalizeLoudness,
    setNormalizeLoudness,
    bitrateKbps,
    setBitrateKbps,
    channelCount,
    setChannelCount,
    gainScale,
    setGainScale,
    soundCuesEnabled,
    setSoundCuesEnabled,
    workbenchStage,
    workbenchError,
    snapshot,
    viewport: media.viewport,
    cursorSec,
    setCursorSec,
    keptDurationSec,
    estimatedBytes,
    historyItems: media.historyItems,
    previewPlaying: media.previewPlaying,
    previewProgressSec: media.previewProgressSec,
    playCue,
    analyzeCapturedBlob,
    stopPreview,
    togglePreviewPlayback,
    seekAndPlay,
    setTrimBounds,
    updateRegionEdge,
    shiftRegion,
    selectRegion,
    splitAtCursor,
    removeActiveRegion,
    rerunAutoCut,
    cutMiddleRange,
    resetToOriginalTrack,
    zoomAtRatio: (multiplier: number, anchorRatioX: number) =>
      snapshot && media.zoomAtRatio(snapshot.workingTrack.durationSec, multiplier, anchorRatioX),
    panBySec: (deltaSec: number) =>
      snapshot && media.panBySec(snapshot.workingTrack.durationSec, deltaSec),
    panToRatio: (centerRatio: number) =>
      snapshot && media.panToRatio(snapshot.workingTrack.durationSec, centerRatio),
    resetZoom: () => snapshot && resetViewport(snapshot.workingTrack.durationSec),
    loadHistoryTake,
    togglePinHistoryTake: media.togglePinHistoryTake,
    deleteHistoryTake: media.deleteHistoryTake,
    renameHistoryTake: media.renameHistoryTake,
    exportForDownload,
    sendPreparedToDrive,
    dismissWorkbench,
  };
}
