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
  const autoEndedFiredRef = useRef(false);
  const onAutoEndedRef = useRef(onAutoEnded);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);

  useEffect(() => {
    onAutoEndedRef.current = onAutoEnded;
  });

  const stopAudio = useCallback(() => {
    ambientAudioSource.clear(analyserRef.current);
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    setIsPlaying(false);
  }, []);

  useEffect(() => {
    autoEndedFiredRef.current = false;

    if (!src) {
      return undefined;
    }

    const el = new Audio(src);
    el.preload = 'auto';
    audioRef.current = el;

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
    };
    const handleUnlockGesture = () => {
      if (!el.paused) {
        ambientAudioSource.resumeIfSuspended();
      }
    };
    const handlePause = () => {
      ambientAudioSource.clear(analyserRef.current);
      setIsPlaying(false);
    };
    const handleEnded = () => {
      ambientAudioSource.clear(analyserRef.current);
      setIsPlaying(false);
      if (!autoEndedFiredRef.current) {
        autoEndedFiredRef.current = true;
        onAutoEndedRef.current();
      }
    };
    const handleError = () => {
      ambientAudioSource.clear(analyserRef.current);
      setIsPlaying(false);
      setPlaybackBlocked(true);
    };

    el.addEventListener('play', handlePlay);
    el.addEventListener('pause', handlePause);
    el.addEventListener('ended', handleEnded);
    el.addEventListener('error', handleError);
    window.addEventListener('pointerdown', handleUnlockGesture, { passive: true });
    window.addEventListener('keydown', handleUnlockGesture, { passive: true });

    if (autoPlay) {
      el.play().catch(() => {
        ambientAudioSource.clear(analyserRef.current);
        setIsPlaying(false);
        setPlaybackBlocked(true);
      });
    }

    return () => {
      el.removeEventListener('play', handlePlay);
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
    el.currentTime = 0;
    const graph = attachAudioElementAnalyser(el);
    if (graph) {
      analyserRef.current = graph.analyser;
      ambientAudioSource.setActive(graph.ctx, graph.analyser);
    }
    el.play().catch(() => {
      ambientAudioSource.clear(analyserRef.current);
      setIsPlaying(false);
      setPlaybackBlocked(true);
    });
  }, []);

  return {
    hasAudio: Boolean(src),
    isPlaying,
    playbackBlocked,
    toggleOrReplay,
    stopAudio,
  };
}
