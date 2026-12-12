'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  createFullViewport,
  createWebAudioBufferFromTrack,
  getAudioContextConstructor,
  panViewportBySec,
  panViewportToCenterRatio,
  WebAudioCueSynth,
  zoomViewportAroundAnchor,
  type AudioViewportWindow,
  type PcmAudioTrack,
  type StudioCueKind,
} from '@/shared/lib/voice';
import {
  deleteSoundStudioTake,
  listSoundStudioTakes,
  loadSoundStudioTakeBlob,
  renameSoundStudioTake,
  togglePinSoundStudioTake,
  type SoundStudioHistoryItem,
} from './sound-studio-history';

/**
 * Coordinates Web Audio range preview playback, zoom/pan viewport state, tactile cues,
 * and IndexedDB take history actions for Sound Studio hooks.
 */
export function useSoundStudioPlaybackAndHistory(soundCuesEnabled: boolean) {
  const [viewport, setViewport] = useState<AudioViewportWindow>(() => createFullViewport(0));
  const [previewPlaying, setPreviewPlaying] = useState(false);
  const [previewProgressSec, setPreviewProgressSec] = useState(0);
  const [historyItems, setHistoryItems] = useState<SoundStudioHistoryItem[]>([]);

  const previewCtxRef = useRef<AudioContext | null>(null);
  const previewSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const previewRafRef = useRef<number | null>(null);
  const cueSynthRef = useRef<WebAudioCueSynth | null>(null);

  const playCue = useCallback(
    (kind: StudioCueKind) => {
      if (!soundCuesEnabled) return;
      if (!cueSynthRef.current) {
        cueSynthRef.current = new WebAudioCueSynth();
      }
      cueSynthRef.current.play(kind);
    },
    [soundCuesEnabled],
  );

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
        // Already halted.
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
    let active = true;
    void listSoundStudioTakes().then((items) => {
      if (active) setHistoryItems(items);
    });
    return () => {
      active = false;
      stopPreview();
      cueSynthRef.current?.dispose();
    };
  }, [stopPreview]);

  const startPlaybackFrom = useCallback(
    (playbackTrack: PcmAudioTrack, startOffsetSec = 0) => {
      const Ctor = getAudioContextConstructor();
      if (!Ctor) {
        toast.error('Browser tidak mendukung pratinjau audio Web Audio.');
        return;
      }

      stopPreview();
      const ctx = new Ctor();
      const audioBuffer = createWebAudioBufferFromTrack(ctx, playbackTrack);
      const src = ctx.createBufferSource();
      src.buffer = audioBuffer;
      src.connect(ctx.destination);

      previewCtxRef.current = ctx;
      previewSourceRef.current = src;
      setPreviewPlaying(true);

      const safeOffset = Math.max(0, Math.min(playbackTrack.durationSec - 0.02, startOffsetSec));
      const startTime = ctx.currentTime;
      const totalDur = playbackTrack.durationSec;

      src.onended = () => stopPreview();

      const updateProgress = () => {
        if (!previewCtxRef.current || !previewSourceRef.current) return;
        const elapsed = Math.min(totalDur, safeOffset + Math.max(0, ctx.currentTime - startTime));
        setPreviewProgressSec(elapsed);
        previewRafRef.current = requestAnimationFrame(updateProgress);
      };

      src.start(0, safeOffset);
      previewRafRef.current = requestAnimationFrame(updateProgress);
    },
    [stopPreview],
  );

  const zoomAtRatio = useCallback(
    (durationSec: number, zoomMultiplier: number, anchorRatioX: number) => {
      setViewport((curr) => zoomViewportAroundAnchor(curr, zoomMultiplier, anchorRatioX, durationSec));
    },
    [],
  );

  const panBySec = useCallback((durationSec: number, deltaSec: number) => {
    setViewport((curr) => panViewportBySec(curr, deltaSec, durationSec));
  }, []);

  const panToRatio = useCallback((durationSec: number, centerRatio: number) => {
    setViewport((curr) => panViewportToCenterRatio(curr, centerRatio, durationSec));
  }, []);

  const resetViewport = useCallback((durationSec = 0) => {
    setViewport(createFullViewport(durationSec));
  }, []);

  const refreshHistory = useCallback(async () => {
    setHistoryItems(await listSoundStudioTakes());
  }, []);

  const togglePinHistoryTake = useCallback(async (id: string) => {
    setHistoryItems(await togglePinSoundStudioTake(id));
  }, []);

  const deleteHistoryTake = useCallback(async (id: string) => {
    setHistoryItems(await deleteSoundStudioTake(id));
  }, []);

  const renameHistoryTake = useCallback(async (id: string, title: string) => {
    setHistoryItems(await renameSoundStudioTake(id, title));
  }, []);

  const loadTakeBlobOrNotify = useCallback(async (id: string) => {
    const blob = await loadSoundStudioTakeBlob(id);
    if (!blob) {
      toast.error('Berkas rekaman tidak ditemukan di penyimpanan lokal.');
      return null;
    }
    return blob;
  }, []);

  return {
    viewport,
    previewPlaying,
    previewProgressSec,
    historyItems,
    playCue,
    stopPreview,
    startPlaybackFrom,
    zoomAtRatio,
    panBySec,
    panToRatio,
    resetViewport,
    refreshHistory,
    togglePinHistoryTake,
    deleteHistoryTake,
    renameHistoryTake,
    loadTakeBlobOrNotify,
  };
}
