import type { AudioElementSpectrum } from '@/shared/lib/voice';

export interface FlowItAudioRefs {
  audioRef: { current: HTMLAudioElement | null };
  audioSrcRef: { current: string | null };
  spectrumRef: { current: AudioElementSpectrum | null };
  clockRafRef: { current: number | null };
}

export function detachFlowItAudioHandlers(audio: HTMLAudioElement): void {
  audio.onplaying = null;
  audio.oncanplay = null;
  audio.ontimeupdate = null;
  audio.onended = null;
  audio.onerror = null;
}

export function disposeFlowItAudioElement(audio: HTMLAudioElement): void {
  detachFlowItAudioHandlers(audio);
  audio.pause();
  audio.removeAttribute('src');
  audio.load();
}

export function stopFlowItClockLoop(clockRafRef: { current: number | null }): void {
  if (clockRafRef.current !== null && typeof cancelAnimationFrame === 'function') {
    cancelAnimationFrame(clockRafRef.current);
    clockRafRef.current = null;
  }
}

/**
 * Wires HTMLAudioElement lifecycle events, spectrum sampling, and rAF clock updates
 * for both fresh node playback and mid-playback resume from a paused timestamp.
 */
export function attachFlowItAudioPlayback(params: {
  audio: HTMLAudioElement;
  spectrum: AudioElementSpectrum;
  refs: FlowItAudioRefs;
  isCurrentRun: () => boolean;
  onTimeSec: (timeSec: number) => void;
  onBars: (bars: number[]) => void;
  onAudioPlaying: () => void;
  onAudioEnded: () => void;
  onAudioError: (message: string) => void;
}): void {
  const {
    audio,
    spectrum,
    refs,
    isCurrentRun,
    onTimeSec,
    onBars,
    onAudioPlaying,
    onAudioEnded,
    onAudioError,
  } = params;

  const syncAudioClock = () => {
    if (!isCurrentRun()) return;
    const t = Number(audio.currentTime);
    if (Number.isFinite(t)) onTimeSec(t);
  };

  const tickClock = () => {
    if (!isCurrentRun() || refs.audioRef.current !== audio || audio.paused) {
      refs.clockRafRef.current = null;
      return;
    }
    syncAudioClock();
    refs.clockRafRef.current =
      typeof requestAnimationFrame === 'function' ? requestAnimationFrame(tickClock) : null;
  };

  const markAudioPlaying = () => {
    if (!isCurrentRun()) return;
    syncAudioClock();
    if (refs.clockRafRef.current === null && typeof requestAnimationFrame === 'function') {
      refs.clockRafRef.current = requestAnimationFrame(tickClock);
    }
    onAudioPlaying();
  };

  audio.onplaying = markAudioPlaying;
  audio.oncanplay = markAudioPlaying;
  audio.ontimeupdate = syncAudioClock;

  audio.onended = () => {
    if (!isCurrentRun()) return;
    spectrum.stop();
    stopFlowItClockLoop(refs.clockRafRef);
    onBars([]);
    onAudioEnded();
  };

  audio.onerror = () => {
    if (!isCurrentRun()) return;
    spectrum.stop();
    stopFlowItClockLoop(refs.clockRafRef);
    onBars([]);
    onAudioError('Audio tidak dapat diputar, melanjutkan alur.');
  };

  spectrum.start(audio, ({ bars }) => {
    if (!isCurrentRun()) return;
    onBars(bars);
  });

  const playPromise = audio.play();
  if (playPromise && typeof playPromise.catch === 'function') {
    playPromise.catch(() => {
      if (!isCurrentRun()) return;
      spectrum.stop();
      stopFlowItClockLoop(refs.clockRafRef);
      onBars([]);
      onAudioError('Pemutaran audio ditahan browser, melanjutkan alur.');
    });
  }
}

export function suspendActiveAudioOnPause(
  phase: string,
  refs: Pick<FlowItAudioRefs, 'audioRef' | 'audioSrcRef'>,
  onResetTime: () => void,
): void {
  if (phase === 'playing_audio' && refs.audioRef.current) {
    detachFlowItAudioHandlers(refs.audioRef.current);
    refs.audioRef.current.pause();
    return;
  }
  if (phase === 'loading_audio' && refs.audioRef.current) {
    disposeFlowItAudioElement(refs.audioRef.current);
    refs.audioRef.current = null;
    refs.audioSrcRef.current = null;
    onResetTime();
  }
}
