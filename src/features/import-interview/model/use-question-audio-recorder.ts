'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  QUESTION_AUDIO_CAPTURE_CONFIG,
  type QuestionAudioCaptureSourceMode,
} from '@/shared/config';
import {
  AudioRecorderAdapter,
  LevelMeter,
  getAudioCaptureEngine,
  releaseCaptureStream,
} from '@/shared/lib/voice';
import {
  formatCaptureFailureMessage,
  useOptionalBuilderMediaCapture,
} from '../ui/BuilderMediaCaptureContext';
import { useQuestionAudioWorkbench } from './use-question-audio-workbench';

export type QuestionRecorderStage =
  | 'idle'
  | 'arming'
  | 'recording'
  | 'analyzing'
  | 'ready'
  | 'exporting'
  | 'error';

interface UseQuestionAudioRecorderOptions {
  questionId: string;
  interviewId?: string;
  onSendFileToDrive: (file: File) => Promise<void>;
}

/**
 * Coordinates in-app session-persistent capture (`tab` & `mic`) including pause/resume
 * timer accounting with post-capture Silero VAD / Sound Studio workbench editing.
 */
export function useQuestionAudioRecorder({
  questionId,
  interviewId,
  onSendFileToDrive,
}: UseQuestionAudioRecorderOptions) {
  const sessionCapture = useOptionalBuilderMediaCapture();
  const workbench = useQuestionAudioWorkbench({
    questionId,
    interviewId,
    onSendFileToDrive,
  });

  const [sourceMode, setSourceMode] = useState<QuestionAudioCaptureSourceMode>(
    QUESTION_AUDIO_CAPTURE_CONFIG.DEFAULT_SOURCE_MODE,
  );
  const [capturePhase, setCapturePhase] = useState<'idle' | 'arming' | 'recording' | 'error'>('idle');
  const [isPaused, setIsPaused] = useState(false);
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [levels, setLevels] = useState<number[]>([]);

  const standaloneRootStreamRef = useRef<MediaStream | null>(null);
  const [standaloneArmedMode, setStandaloneArmedMode] =
    useState<QuestionAudioCaptureSourceMode | null>(null);

  const recorderRef = useRef<AudioRecorderAdapter | null>(null);
  const levelMeterRef = useRef<LevelMeter | null>(null);
  const activeTakeStreamRef = useRef<MediaStream | null>(null);
  const tickTimerRef = useRef<number | null>(null);
  const maxTimerRef = useRef<number | null>(null);
  const activeSegmentStartRef = useRef<number>(0);
  const accumulatedMsRef = useRef<number>(0);
  const stopRef = useRef<() => Promise<void>>(async () => undefined);

  const stopLiveCaptureHardware = useCallback(async () => {
    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    if (maxTimerRef.current !== null) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
    await levelMeterRef.current?.stop();
    levelMeterRef.current = null;
    releaseCaptureStream(activeTakeStreamRef.current);
    activeTakeStreamRef.current = null;
    setLevels([]);
    setIsPaused(false);
  }, []);

  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      void stopLiveCaptureHardware();
      releaseCaptureStream(standaloneRootStreamRef.current);
      standaloneRootStreamRef.current = null;
    };
  }, [stopLiveCaptureHardware]);

  const isSessionArmed = sessionCapture
    ? sessionCapture.statusByMode[sourceMode] === 'armed'
    : standaloneArmedMode === sourceMode;

  const isSourceSupported = sessionCapture
    ? sessionCapture.isSourceSupported(sourceMode)
    : getAudioCaptureEngine(sourceMode).isSupported();

  const armCurrentSource = useCallback(async (): Promise<boolean> => {
    setCaptureError(null);
    if (sessionCapture) {
      setCapturePhase('arming');
      const res = await sessionCapture.armSession(sourceMode);
      if (!res.ok) {
        setCapturePhase('error');
        setCaptureError(res.message);
        workbench.playCue('error');
        return false;
      }
      setCapturePhase('idle');
      toast.success(
        sourceMode === 'tab'
          ? 'Izin Audio Tab aktif untuk seluruh sesi ini.'
          : 'Mikrofon siap digunakan untuk sesi ini.',
      );
      return true;
    }

    const existing = standaloneRootStreamRef.current;
    if (
      standaloneArmedMode === sourceMode &&
      existing?.getAudioTracks().some((t) => t.readyState === 'live')
    ) {
      return true;
    }

    releaseCaptureStream(existing);
    standaloneRootStreamRef.current = null;
    setCapturePhase('arming');
    const engine = getAudioCaptureEngine(sourceMode);
    const res = await engine.acquireSessionStream();
    if (!res.ok) {
      setCapturePhase('error');
      setCaptureError(formatCaptureFailureMessage(sourceMode, res.reason));
      workbench.playCue('error');
      return false;
    }
    standaloneRootStreamRef.current = res.stream;
    setStandaloneArmedMode(sourceMode);
    setCapturePhase('idle');
    return true;
  }, [sessionCapture, sourceMode, standaloneArmedMode, workbench]);

  const acquireTakeForCurrentSource = useCallback(async () => {
    if (sessionCapture) {
      return sessionCapture.acquireTakeStream(sourceMode);
    }
    const armed = await armCurrentSource();
    if (!armed || !standaloneRootStreamRef.current) {
      return {
        ok: false as const,
        reason: 'cancelled' as const,
        message: captureError ?? 'Izin rekam tidak tersedia.',
      };
    }
    const engine = getAudioCaptureEngine(sourceMode);
    const takeStream = engine.createTakeStream(standaloneRootStreamRef.current);
    if (!takeStream) {
      return {
        ok: false as const,
        reason: 'no-tab-audio' as const,
        message: formatCaptureFailureMessage(sourceMode, 'no-tab-audio'),
      };
    }
    return { ok: true as const, stream: standaloneRootStreamRef.current, takeStream };
  }, [armCurrentSource, captureError, sessionCapture, sourceMode]);

  const stopRecordingAndProcess = useCallback(async () => {
    const adapter = recorderRef.current;
    if (!adapter) return;
    recorderRef.current = null;
    workbench.playCue('stop');

    const output = await adapter.stop();
    await stopLiveCaptureHardware();
    setCapturePhase('idle');

    if (!output.blob || output.blob.size === 0) {
      setCapturePhase('error');
      setCaptureError('Rekaman kosong. Pastikan suara sudah diputar sebelum berhenti.');
      return;
    }

    await workbench.analyzeCapturedBlob(output.blob, {
      saveToHistory: true,
      sourceMode,
      title: sourceMode === 'tab' ? `Audio Tab (${questionId})` : `Rekaman Mic (${questionId})`,
    });
  }, [questionId, sourceMode, stopLiveCaptureHardware, workbench]);

  useEffect(() => {
    stopRef.current = stopRecordingAndProcess;
  }, [stopRecordingAndProcess]);

  const stage: QuestionRecorderStage =
    capturePhase === 'arming' || capturePhase === 'recording'
      ? capturePhase
      : workbench.workbenchStage !== 'idle'
        ? workbench.workbenchStage
        : capturePhase === 'error'
          ? 'error'
          : 'idle';

  const errorMessage = captureError ?? workbench.workbenchError;

  const scheduleMaxTimer = useCallback((remainingMs: number) => {
    if (maxTimerRef.current !== null) {
      window.clearTimeout(maxTimerRef.current);
    }
    maxTimerRef.current = window.setTimeout(
      () => void stopRef.current(),
      Math.max(100, remainingMs),
    );
  }, []);

  const startRecording = useCallback(async () => {
    if (stage === 'recording' || stage === 'analyzing' || stage === 'exporting') return;
    workbench.stopPreview();
    setCaptureError(null);
    setCapturePhase('arming');

    const acquired = await acquireTakeForCurrentSource();
    if (!acquired.ok) {
      setCapturePhase('error');
      setCaptureError(acquired.message);
      workbench.playCue('error');
      return;
    }

    const adapter = new AudioRecorderAdapter();
    if (!adapter.start(acquired.takeStream)) {
      releaseCaptureStream(acquired.takeStream);
      setCapturePhase('error');
      setCaptureError('Browser tidak mendukung perekaman audio MediaRecorder.');
      return;
    }

    for (const track of acquired.takeStream.getAudioTracks()) {
      track.addEventListener(
        'ended',
        () => {
          if (recorderRef.current === adapter) {
            void stopRef.current();
          }
        },
        { once: true },
      );
    }

    recorderRef.current = adapter;
    activeTakeStreamRef.current = acquired.takeStream;
    accumulatedMsRef.current = 0;
    activeSegmentStartRef.current = Date.now();
    setElapsedMs(0);
    setIsPaused(false);
    setCapturePhase('recording');
    workbench.playCue('start');

    const meter = new LevelMeter();
    levelMeterRef.current = meter;
    meter.start(acquired.takeStream, ({ bars }) => {
      setLevels(bars);
    });

    tickTimerRef.current = window.setInterval(() => {
      setElapsedMs(accumulatedMsRef.current + (Date.now() - activeSegmentStartRef.current));
    }, 100);

    scheduleMaxTimer(QUESTION_AUDIO_CAPTURE_CONFIG.MAX_CAPTURE_SECONDS * 1000);
  }, [acquireTakeForCurrentSource, scheduleMaxTimer, stage, workbench]);

  const pauseRecording = useCallback(() => {
    const adapter = recorderRef.current;
    if (!adapter || !adapter.pause()) return;

    accumulatedMsRef.current += Date.now() - activeSegmentStartRef.current;
    setElapsedMs(accumulatedMsRef.current);
    setIsPaused(true);

    if (tickTimerRef.current !== null) {
      window.clearInterval(tickTimerRef.current);
      tickTimerRef.current = null;
    }
    if (maxTimerRef.current !== null) {
      window.clearTimeout(maxTimerRef.current);
      maxTimerRef.current = null;
    }
    workbench.playCue('pause');
  }, [workbench]);

  const resumeRecording = useCallback(() => {
    const adapter = recorderRef.current;
    if (!adapter || !adapter.resume()) return;

    activeSegmentStartRef.current = Date.now();
    setIsPaused(false);

    tickTimerRef.current = window.setInterval(() => {
      setElapsedMs(accumulatedMsRef.current + (Date.now() - activeSegmentStartRef.current));
    }, 100);

    const remainingMs =
      QUESTION_AUDIO_CAPTURE_CONFIG.MAX_CAPTURE_SECONDS * 1000 - accumulatedMsRef.current;
    scheduleMaxTimer(remainingMs);
    workbench.playCue('resume');
  }, [scheduleMaxTimer, workbench]);

  const cancelRecording = useCallback(() => {
    recorderRef.current?.cancel();
    recorderRef.current = null;
    void stopLiveCaptureHardware();
    setElapsedMs(0);
    setCapturePhase('idle');
    setCaptureError(null);
  }, [stopLiveCaptureHardware]);

  const releaseSessionPermission = useCallback(() => {
    if (sessionCapture) {
      sessionCapture.releaseSession(sourceMode);
    } else {
      releaseCaptureStream(standaloneRootStreamRef.current);
      standaloneRootStreamRef.current = null;
      setStandaloneArmedMode(null);
    }
  }, [sessionCapture, sourceMode]);

  const loadLocalFileForTrim = useCallback(
    async (file: File) => {
      await workbench.analyzeCapturedBlob(file, {
        saveToHistory: true,
        sourceMode: 'file',
        title: file.name,
      });
    },
    [workbench],
  );

  const dismissWorkbench = useCallback(() => {
    setCapturePhase('idle');
    setCaptureError(null);
    workbench.dismissWorkbench();
  }, [workbench]);

  return {
    sourceMode,
    setSourceMode,
    vadEngine: workbench.vadEngine,
    vadMode: workbench.vadMode,
    exportFormat: workbench.exportFormat,
    setExportFormat: workbench.setExportFormat,
    normalizeLoudness: workbench.normalizeLoudness,
    setNormalizeLoudness: workbench.setNormalizeLoudness,
    bitrateKbps: workbench.bitrateKbps,
    setBitrateKbps: workbench.setBitrateKbps,
    channelCount: workbench.channelCount,
    setChannelCount: workbench.setChannelCount,
    gainScale: workbench.gainScale,
    setGainScale: workbench.setGainScale,
    soundCuesEnabled: workbench.soundCuesEnabled,
    setSoundCuesEnabled: workbench.setSoundCuesEnabled,
    stage,
    isPaused,
    errorMessage,
    elapsedMs,
    levels,
    snapshot: workbench.snapshot,
    viewport: workbench.viewport,
    cursorSec: workbench.cursorSec,
    setCursorSec: workbench.setCursorSec,
    keptDurationSec: workbench.keptDurationSec,
    estimatedBytes: workbench.estimatedBytes,
    historyItems: workbench.historyItems,
    previewPlaying: workbench.previewPlaying,
    previewProgressSec: workbench.previewProgressSec,
    isSessionArmed,
    isSourceSupported,
    armCurrentSource,
    startRecording,
    pauseRecording,
    resumeRecording,
    stopRecordingAndProcess,
    cancelRecording,
    releaseSessionPermission,
    loadLocalFileForTrim,
    togglePreviewPlayback: workbench.togglePreviewPlayback,
    seekAndPlay: workbench.seekAndPlay,
    setTrimBounds: workbench.setTrimBounds,
    updateRegionEdge: workbench.updateRegionEdge,
    shiftRegion: workbench.shiftRegion,
    selectRegion: workbench.selectRegion,
    splitAtCursor: workbench.splitAtCursor,
    removeActiveRegion: workbench.removeActiveRegion,
    rerunAutoCut: workbench.rerunAutoCut,
    cutMiddleRange: workbench.cutMiddleRange,
    resetToOriginalTrack: workbench.resetToOriginalTrack,
    zoomAtRatio: workbench.zoomAtRatio,
    panBySec: workbench.panBySec,
    panToRatio: workbench.panToRatio,
    resetZoom: workbench.resetZoom,
    loadHistoryTake: workbench.loadHistoryTake,
    togglePinHistoryTake: workbench.togglePinHistoryTake,
    deleteHistoryTake: workbench.deleteHistoryTake,
    renameHistoryTake: workbench.renameHistoryTake,
    exportForDownload: workbench.exportForDownload,
    sendPreparedToDrive: workbench.sendPreparedToDrive,
    dismissWorkbench,
  };
}
