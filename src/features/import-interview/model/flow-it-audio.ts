import { AudioElementSpectrum } from '@/shared/lib/voice';

export interface FlowItAudioRefs {
  audioRef: { current: HTMLAudioElement | null };
  audioSrcRef: { current: string | null };
  spectrumRef: { current: AudioElementSpectrum | null };
  clockRafRef: { current: number | null };
}

export function disposeFlowItAudioResources(
  refs: FlowItAudioRefs,
  onResetTime: () => void,
): void {
  stopFlowItClockLoop(refs.clockRafRef);
  if (refs.spectrumRef.current) {
    refs.spectrumRef.current.stop();
    refs.spectrumRef.current = null;
  }
  if (refs.audioRef.current) {
    disposeFlowItAudioElement(refs.audioRef.current);
    refs.audioRef.current = null;
  }
  refs.audioSrcRef.current = null;
  onResetTime();
}

export function prepareFlowItAudioInstance(
  audioSrc: string | null,
  refs: Pick<FlowItAudioRefs, 'audioRef' | 'audioSrcRef' | 'spectrumRef'>,
): { audio: HTMLAudioElement; spectrum: AudioElementSpectrum } {
  const reuseExisting = Boolean(audioSrc && refs.audioRef.current && refs.audioSrcRef.current === audioSrc);
  if (!reuseExisting && refs.audioRef.current) {
    disposeFlowItAudioElement(refs.audioRef.current);
    refs.audioRef.current = null;
  }
  const audio = reuseExisting && refs.audioRef.current ? refs.audioRef.current : new Audio(audioSrc ?? '');
  if (!reuseExisting) {
    audio.crossOrigin = 'anonymous';
    refs.audioRef.current = audio;
    refs.audioSrcRef.current = audioSrc;
  }
  const spectrum = refs.spectrumRef.current ?? new AudioElementSpectrum();
  refs.spectrumRef.current = spectrum;
  return { audio, spectrum };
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
  if (
    (phase === 'playing_audio' || phase === 'playing_post_media_audio') &&
    refs.audioRef.current
  ) {
    detachFlowItAudioHandlers(refs.audioRef.current);
    refs.audioRef.current.pause();
    return;
  }
  if (
    (phase === 'loading_audio' || phase === 'loading_post_media_audio') &&
    refs.audioRef.current
  ) {
    disposeFlowItAudioElement(refs.audioRef.current);
    refs.audioRef.current = null;
    refs.audioSrcRef.current = null;
    onResetTime();
  }
}

export function launchFlowItAudioBeat(params: {
  audioSrc: string;
  beat: 'bridging' | 'post_media';
  mode: 'fresh' | 'resume_playing';
  refs: FlowItAudioRefs;
  isCurrentRun: () => boolean;
  onTimeSec: (timeSec: number) => void;
  onBars: (bars: number[]) => void;
  onPhaseChange: (phase: 'loading_audio' | 'playing_audio' | 'loading_post_media_audio' | 'playing_post_media_audio') => void;
  onAudioEnded: () => void;
  onAudioError: (message: string) => void;
}): void {
  const {
    audioSrc,
    beat,
    mode,
    refs,
    isCurrentRun,
    onTimeSec,
    onBars,
    onPhaseChange,
    onAudioEnded,
    onAudioError,
  } = params;
  const loadingPhase = beat === 'post_media' ? 'loading_post_media_audio' : 'loading_audio';
  const playingPhase = beat === 'post_media' ? 'playing_post_media_audio' : 'playing_audio';
  const canReuse = mode === 'resume_playing' && refs.audioSrcRef.current === audioSrc;
  const { audio, spectrum } = prepareFlowItAudioInstance(audioSrc, refs);

  if (!canReuse) {
    onBars([]);
    onTimeSec(0);
  }
  onPhaseChange(canReuse ? playingPhase : loadingPhase);
  attachFlowItAudioPlayback({
    audio,
    spectrum,
    refs,
    isCurrentRun,
    onTimeSec,
    onBars,
    onAudioPlaying: () => onPhaseChange(playingPhase),
    onAudioEnded,
    onAudioError,
  });
}
