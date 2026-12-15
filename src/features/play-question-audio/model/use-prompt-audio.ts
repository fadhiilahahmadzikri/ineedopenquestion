'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import {
  ambientAudioSource,
  attachAudioElementAnalyser,
  resumeSharedMediaAudioContext,
} from '@/shared/lib/voice';
import {
  invalidatePreloadedAudioUrl,
  resolveCachedAudioPlaybackSrc,
} from './prompt-audio-preloader';

export type PromptAudioDiagnosticType =
  | 'audio.playback_blocked'
  | 'audio.playback_error'
  | 'audio.stall_detected';

export interface PromptAudioDiagnosticEvent {
  type: PromptAudioDiagnosticType;
  questionId: string;
  src: string;
  retryAttempt?: number;
}

interface UsePromptAudioOptions {
  src: string | null | undefined;
  questionId: string;
  autoPlay?: boolean;
  onAutoEnded: () => void;
  onDiagnostic?: (event: PromptAudioDiagnosticEvent) => void;
}

export function usePromptAudio({
  src,
  questionId,
  autoPlay = true,
  onAutoEnded,
  onDiagnostic,
}: UsePromptAudioOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const onAutoEndedRef = useRef(onAutoEnded);
  const onDiagnosticRef = useRef(onDiagnostic);
  const activeSrcRef = useRef(src ?? null);
  const unlockingRef = useRef(false);

  const trackKey = `${questionId}:${src ?? ''}`;
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);
  const [stalledTrackKey, setStalledTrackKey] = useState<string | null>(null);
  const [failedTrackKey, setFailedTrackKey] = useState<string | null>(null);
  const [completedTrackKey, setCompletedTrackKey] = useState<string | null>(null);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);

  const hasCompletedOnce = Boolean(src) && completedTrackKey === trackKey;
  const loadFailed = Boolean(src) && failedTrackKey === trackKey;
  const loadStalled = Boolean(src) && stalledTrackKey === trackKey;

  useEffect(() => {
    onAutoEndedRef.current = onAutoEnded;
    onDiagnosticRef.current = onDiagnostic;
    activeSrcRef.current = src ?? null;
  });

  const getOrCreateAudioElement = useCallback((initialSrc?: string): HTMLAudioElement => {
    const existing = audioRef.current;
    if (existing) {
      existing.preload = 'auto';
      return existing;
    }
    const created = new Audio(initialSrc ?? '');
    created.preload = 'auto';
    audioRef.current = created;
    return created;
  }, []);

  /**
   * Synchronously primes the persistent `<audio>` element and shared `AudioContext` inside a click/tap
   * so delayed question-transition auto-play retains user activation on iOS Safari & Android Chrome.
   */
  const unlockAudio = useCallback(() => {
    void resumeSharedMediaAudioContext();
    const el = getOrCreateAudioElement();
    if (activeSrcRef.current || el.src) return;
    if (typeof el.play !== 'function') return;

    try {
      unlockingRef.current = true;
      el.muted = true;
      el.src = QUESTION_AUDIO_CONFIG.SILENT_UNLOCK_DATA_URI;
      Promise.resolve(el.play())
        .then(() => {
          if (!unlockingRef.current) return;
          el.pause();
          el.muted = false;
          el.currentTime = 0;
          unlockingRef.current = false;
        })
        .catch(() => {
          if (!unlockingRef.current) return;
          el.muted = false;
          unlockingRef.current = false;
        });
    } catch {
      el.muted = false;
      unlockingRef.current = false;
    }
  }, [getOrCreateAudioElement]);

  const stopAudio = useCallback(() => {
    unlockingRef.current = false;
    ambientAudioSource.clear(analyserRef.current);
    const el = audioRef.current;
    if (el) {
      el.muted = false;
      el.pause();
      el.currentTime = 0;
    }
    setCurrentTimeSec(0);
    setIsPlaying(false);
    setIsBuffering(false);
  }, []);

  useEffect(() => {
    if (!src) {
      const el = audioRef.current;
      if (el) {
        unlockingRef.current = false;
        el.pause();
        ambientAudioSource.clear(analyserRef.current);
      }
      return undefined;
    }

    const activeTrackKey = `${questionId}:${src}`;
    let disposed = false;
    let retryCount = 0;
    let usingBlobSrc = false;

    const initialPlayable = resolveCachedAudioPlaybackSrc(src);
    usingBlobSrc = initialPlayable !== src;

    const hadExisting = Boolean(audioRef.current);
    const el = getOrCreateAudioElement(initialPlayable);
    unlockingRef.current = false;
    el.muted = false;
    if (hadExisting) {
      el.pause();
      el.src = initialPlayable;
      el.currentTime = 0;
      if (typeof el.load === 'function') {
        el.load();
      }
    }

    let rafId: number | null = null;
    let retryTimerId: number | null = null;
    let stallTimerId: number | null = null;
    let lastTimeEmitMs = 0;

    const clearStallTimer = () => {
      if (stallTimerId !== null) {
        window.clearTimeout(stallTimerId);
        stallTimerId = null;
      }
    };

    const clearRetryTimer = () => {
      if (retryTimerId !== null) {
        window.clearTimeout(retryTimerId);
        retryTimerId = null;
      }
    };

    const armStallTimer = () => {
      clearStallTimer();
      stallTimerId = window.setTimeout(() => {
        stallTimerId = null;
        if (disposed) return;
        setStalledTrackKey(activeTrackKey);
        onDiagnosticRef.current?.({
          type: 'audio.stall_detected',
          questionId,
          src,
        });
      }, QUESTION_AUDIO_CONFIG.CLIENT_STALL_UNLOCK_MS);
    };

    const stopTimeTicker = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const emitTimeThrottled = (force = false) => {
      const now = performance.now();
      if (force || now - lastTimeEmitMs >= QUESTION_AUDIO_CONFIG.TIME_TICK_INTERVAL_MS) {
        lastTimeEmitMs = now;
        setCurrentTimeSec(el.currentTime || 0);
      }
    };

    const tickTime = () => {
      if (disposed || el.paused) {
        rafId = null;
        return;
      }
      emitTimeThrottled(false);
      rafId = requestAnimationFrame(tickTime);
    };

    const attachLive = () => {
      const graph = attachAudioElementAnalyser(el);
      if (graph) {
        analyserRef.current = graph.analyser;
        ambientAudioSource.setActive(graph.ctx, graph.analyser);
      }
    };

    const triggerPlayback = () => {
      if (disposed) return;
      unlockingRef.current = false;
      el.muted = false;
      setFailedTrackKey(null);
      setStalledTrackKey(null);
      setPlaybackBlocked(false);
      setIsBuffering(el.readyState !== undefined && el.readyState < 3);
      armStallTimer();
      attachLive();
      Promise.resolve(el.play()).catch(() => {
        if (disposed) return;
        clearStallTimer();
        ambientAudioSource.clear(analyserRef.current);
        setIsPlaying(false);
        setIsBuffering(false);
        setPlaybackBlocked(true);
        onDiagnosticRef.current?.({
          type: 'audio.playback_blocked',
          questionId,
          src,
        });
      });
    };

    const handlePlay = () => {
      if (unlockingRef.current) return;
      attachLive();
      ambientAudioSource.resumeIfSuspended();
      setPlaybackBlocked(false);
      setStalledTrackKey(null);
      setIsPlaying(true);
      emitTimeThrottled(true);
      stopTimeTicker();
      rafId = requestAnimationFrame(tickTime);
    };

    const handlePlaying = () => {
      if (unlockingRef.current) return;
      clearStallTimer();
      attachLive();
      ambientAudioSource.resumeIfSuspended();
      setIsBuffering(false);
      setStalledTrackKey(null);
      setIsPlaying(true);
      emitTimeThrottled(true);
      stopTimeTicker();
      rafId = requestAnimationFrame(tickTime);
    };

    const handleWaiting = () => {
      if (unlockingRef.current || el.paused) return;
      setIsBuffering(true);
      if (stallTimerId === null) {
        armStallTimer();
      }
    };

    const handleUnlockGesture = () => {
      void resumeSharedMediaAudioContext();
      if (!el.paused && !unlockingRef.current) {
        attachLive();
        ambientAudioSource.resumeIfSuspended();
      }
    };

    const handleTimeUpdate = () => {
      if (unlockingRef.current) return;
      if ((el.currentTime || 0) > 0) {
        clearStallTimer();
        setIsBuffering(false);
        setStalledTrackKey(null);
      }
      emitTimeThrottled(false);
    };

    const handlePause = () => {
      if (unlockingRef.current) return;
      stopTimeTicker();
      clearStallTimer();
      ambientAudioSource.clear(analyserRef.current);
      emitTimeThrottled(true);
      setIsPlaying(false);
      setIsBuffering(false);
    };

    const handleEnded = () => {
      if (unlockingRef.current) return;
      stopTimeTicker();
      clearStallTimer();
      clearRetryTimer();
      ambientAudioSource.clear(analyserRef.current);
      setIsPlaying(false);
      setIsBuffering(false);
      setStalledTrackKey(null);
      setCurrentTimeSec(0);
      setCompletedTrackKey(activeTrackKey);
      onAutoEndedRef.current();
    };

    const handleError = () => {
      if (unlockingRef.current) return;
      stopTimeTicker();
      clearStallTimer();
      ambientAudioSource.clear(analyserRef.current);

      if (usingBlobSrc) {
        usingBlobSrc = false;
        invalidatePreloadedAudioUrl(src);
        el.src = src;
        if (typeof el.load === 'function') el.load();
        triggerPlayback();
        return;
      }

      const retryDelays = QUESTION_AUDIO_CONFIG.CLIENT_RETRY_DELAYS_MS;
      if (retryCount < retryDelays.length) {
        const delayMs = retryDelays[retryCount]!;
        retryCount += 1;
        setIsBuffering(true);
        clearRetryTimer();
        retryTimerId = window.setTimeout(() => {
          retryTimerId = null;
          if (disposed) return;
          const sep = src.includes('?') ? '&' : '?';
          el.src = `${src}${sep}retry=${retryCount}`;
          if (typeof el.load === 'function') el.load();
          triggerPlayback();
        }, delayMs);
        return;
      }

      setIsPlaying(false);
      setIsBuffering(false);
      setStalledTrackKey(null);
      setCurrentTimeSec(0);
      setPlaybackBlocked(false);
      setFailedTrackKey(activeTrackKey);
      onDiagnosticRef.current?.({
        type: 'audio.playback_error',
        questionId,
        src,
        retryAttempt: retryCount,
      });
    };

    el.addEventListener('play', handlePlay);
    el.addEventListener('playing', handlePlaying);
    el.addEventListener('waiting', handleWaiting);
    el.addEventListener('stalled', handleWaiting);
    el.addEventListener('timeupdate', handleTimeUpdate);
    el.addEventListener('pause', handlePause);
    el.addEventListener('ended', handleEnded);
    el.addEventListener('error', handleError);
    window.addEventListener('pointerdown', handleUnlockGesture, { passive: true });
    window.addEventListener('keydown', handleUnlockGesture, { passive: true });

    if (autoPlay) {
      triggerPlayback();
    }

    return () => {
      disposed = true;
      stopTimeTicker();
      clearStallTimer();
      clearRetryTimer();
      el.removeEventListener('play', handlePlay);
      el.removeEventListener('playing', handlePlaying);
      el.removeEventListener('waiting', handleWaiting);
      el.removeEventListener('stalled', handleWaiting);
      el.removeEventListener('timeupdate', handleTimeUpdate);
      el.removeEventListener('pause', handlePause);
      el.removeEventListener('ended', handleEnded);
      el.removeEventListener('error', handleError);
      window.removeEventListener('pointerdown', handleUnlockGesture);
      window.removeEventListener('keydown', handleUnlockGesture);
      ambientAudioSource.clear(analyserRef.current);
      analyserRef.current = null;
      el.pause();
      setIsPlaying(false);
      setIsBuffering(false);
      setCurrentTimeSec(0);
      setPlaybackBlocked(false);
    };
  }, [autoPlay, getOrCreateAudioElement, questionId, src]);

  useEffect(() => {
    return () => {
      const el = audioRef.current;
      if (!el) return;
      el.pause();
      if (typeof el.removeAttribute === 'function') {
        el.removeAttribute('src');
      }
      if (typeof el.load === 'function') {
        el.load();
      }
      audioRef.current = null;
    };
  }, []);

  const replayAudio = useCallback(() => {
    const el = audioRef.current;
    if (!el || !activeSrcRef.current) return;
    unlockingRef.current = false;
    el.muted = false;
    setFailedTrackKey(null);
    setStalledTrackKey(null);
    setPlaybackBlocked(false);
    void resumeSharedMediaAudioContext();

    if (el.error && typeof el.load === 'function') {
      el.src = resolveCachedAudioPlaybackSrc(activeSrcRef.current);
      el.load();
    }
    el.currentTime = 0;
    setCurrentTimeSec(0);

    const graph = attachAudioElementAnalyser(el);
    if (graph) {
      analyserRef.current = graph.analyser;
      ambientAudioSource.setActive(graph.ctx, graph.analyser);
    }

    Promise.resolve(el.play()).catch(() => {
      ambientAudioSource.clear(analyserRef.current);
      setIsPlaying(false);
      setIsBuffering(false);
      setPlaybackBlocked(true);
    });
  }, []);

  const toggleOrReplay = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    const isActivelyPlaying =
      !el.paused && !el.ended && (el.readyState === undefined || el.readyState >= 2);
    if (isActivelyPlaying) {
      el.pause();
      return;
    }
    replayAudio();
  }, [replayAudio]);

  return {
    hasAudio: Boolean(src),
    isPlaying,
    isBuffering,
    loadStalled,
    playbackBlocked,
    loadFailed,
    hasCompletedOnce,
    currentTimeSec,
    toggleOrReplay,
    replayAudio,
    stopAudio,
    unlockAudio,
  };
}
