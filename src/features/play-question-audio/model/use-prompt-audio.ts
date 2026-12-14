'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ambientAudioSource, attachAudioElementAnalyser } from '@/shared/lib/voice';

interface UsePromptAudioOptions {
  src: string | null | undefined;
  questionId: string;
  autoPlay?: boolean;
  onAutoEnded: () => void;
}

export function usePromptAudio({
  src,
  questionId,
  autoPlay = true,
  onAutoEnded,
}: UsePromptAudioOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const onAutoEndedRef = useRef(onAutoEnded);
  const trackKey = `${questionId}:${src ?? ''}`;
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);
  const [failedTrackKey, setFailedTrackKey] = useState<string | null>(null);
  const [completedTrackKey, setCompletedTrackKey] = useState<string | null>(null);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);

  const hasCompletedOnce = Boolean(src) && completedTrackKey === trackKey;
  const loadFailed = Boolean(src) && failedTrackKey === trackKey;

  useEffect(() => {
    onAutoEndedRef.current = onAutoEnded;
  });

  const playElementFromStart = useCallback((el: HTMLAudioElement) => {
    setFailedTrackKey(null);
    setPlaybackBlocked(false);
    if (el.error && typeof el.load === 'function') {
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
      setPlaybackBlocked(true);
    });
  }, []);

  const stopAudio = useCallback(() => {
    ambientAudioSource.clear(analyserRef.current);
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setCurrentTimeSec(0);
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    if (!src) {
      return undefined;
    }

    const activeTrackKey = `${questionId}:${src}`;
    let disposed = false;

    const el = new Audio(src);
    el.preload = 'auto';
    audioRef.current = el;

    let rafId: number | null = null;
    const stopTimeTicker = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };
    const tickTime = () => {
      if (!el.paused) {
        setCurrentTimeSec(el.currentTime || 0);
        rafId = requestAnimationFrame(tickTime);
      } else {
        rafId = null;
      }
    };

    const attachLive = () => {
      const graph = attachAudioElementAnalyser(el);
      if (graph) {
        analyserRef.current = graph.analyser;
        ambientAudioSource.setActive(graph.ctx, graph.analyser);
      }
    };

    const handlePlay = () => {
      attachLive();
      ambientAudioSource.resumeIfSuspended();
      setPlaybackBlocked(false);
      setIsPlaying(true);
      setCurrentTimeSec(el.currentTime || 0);
      stopTimeTicker();
      rafId = requestAnimationFrame(tickTime);
    };
    const handlePlaying = () => {
      attachLive();
      ambientAudioSource.resumeIfSuspended();
      setCurrentTimeSec(el.currentTime || 0);
      stopTimeTicker();
      rafId = requestAnimationFrame(tickTime);
    };
    const handleUnlockGesture = () => {
      if (!el.paused) {
        ambientAudioSource.resumeIfSuspended();
      }
    };
    const handleTimeUpdate = () => {
      setCurrentTimeSec(el.currentTime || 0);
    };
    const handlePause = () => {
      stopTimeTicker();
      ambientAudioSource.clear(analyserRef.current);
      setCurrentTimeSec(el.currentTime || 0);
      setIsPlaying(false);
    };
    const handleEnded = () => {
      stopTimeTicker();
      ambientAudioSource.clear(analyserRef.current);
      setIsPlaying(false);
      setCurrentTimeSec(0);
      setCompletedTrackKey(activeTrackKey);
      onAutoEndedRef.current();
    };
    const handleError = () => {
      stopTimeTicker();
      ambientAudioSource.clear(analyserRef.current);
      setIsPlaying(false);
      setCurrentTimeSec(0);
      setPlaybackBlocked(false);
      setFailedTrackKey(activeTrackKey);
    };

    el.addEventListener('play', handlePlay);
    el.addEventListener('playing', handlePlaying);
    el.addEventListener('timeupdate', handleTimeUpdate);
    el.addEventListener('pause', handlePause);
    el.addEventListener('ended', handleEnded);
    el.addEventListener('error', handleError);
    window.addEventListener('pointerdown', handleUnlockGesture, { passive: true });
    window.addEventListener('keydown', handleUnlockGesture, { passive: true });

    if (autoPlay) {
      Promise.resolve(el.play()).catch(() => {
        if (disposed) return;
        ambientAudioSource.clear(analyserRef.current);
        setIsPlaying(false);
        setPlaybackBlocked(true);
      });
    }

    return () => {
      disposed = true;
      stopTimeTicker();
      el.removeEventListener('play', handlePlay);
      el.removeEventListener('playing', handlePlaying);
      el.removeEventListener('timeupdate', handleTimeUpdate);
      el.removeEventListener('pause', handlePause);
      el.removeEventListener('ended', handleEnded);
      el.removeEventListener('error', handleError);
      window.removeEventListener('pointerdown', handleUnlockGesture);
      window.removeEventListener('keydown', handleUnlockGesture);
      ambientAudioSource.clear(analyserRef.current);
      analyserRef.current = null;
      el.pause();
      if (audioRef.current === el) {
        audioRef.current = null;
      }
      setIsPlaying(false);
      setCurrentTimeSec(0);
      setPlaybackBlocked(false);
    };
  }, [autoPlay, questionId, src]);

  const toggleOrReplay = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (!el.paused) {
      el.pause();
      return;
    }
    playElementFromStart(el);
  }, [playElementFromStart]);

  const replayAudio = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    playElementFromStart(el);
  }, [playElementFromStart]);

  return {
    hasAudio: Boolean(src),
    isPlaying,
    playbackBlocked,
    loadFailed,
    hasCompletedOnce,
    currentTimeSec,
    toggleOrReplay,
    replayAudio,
    stopAudio,
  };
}
