'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

interface UsePromptAudioOptions {
  src: string | null | undefined;
  questionId: string;
  onAutoEnded: () => void;
}

export function usePromptAudio({ src, questionId, onAutoEnded }: UsePromptAudioOptions) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const autoEndedFiredRef = useRef(false);
  const onAutoEndedRef = useRef(onAutoEnded);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackBlocked, setPlaybackBlocked] = useState(false);

  useEffect(() => {
    onAutoEndedRef.current = onAutoEnded;
  });

  const stopAudio = useCallback(() => {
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

    const handlePlay = () => {
      setPlaybackBlocked(false);
      setIsPlaying(true);
    };
    const handlePause = () => {
      setIsPlaying(false);
    };
    const handleEnded = () => {
      setIsPlaying(false);
      if (!autoEndedFiredRef.current) {
        autoEndedFiredRef.current = true;
        onAutoEndedRef.current();
      }
    };
    const handleError = () => {
      setIsPlaying(false);
      setPlaybackBlocked(true);
    };

    el.addEventListener('play', handlePlay);
    el.addEventListener('pause', handlePause);
    el.addEventListener('ended', handleEnded);
    el.addEventListener('error', handleError);

    el.play().catch(() => {
      setIsPlaying(false);
      setPlaybackBlocked(true);
    });

    return () => {
      el.removeEventListener('play', handlePlay);
      el.removeEventListener('pause', handlePause);
      el.removeEventListener('ended', handleEnded);
      el.removeEventListener('error', handleError);
      el.pause();
      if (audioRef.current === el) {
        audioRef.current = null;
      }
      setIsPlaying(false);
      setPlaybackBlocked(false);
    };
  }, [questionId, src]);

  const toggleOrReplay = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    if (!el.paused) {
      el.pause();
      return;
    }
    el.currentTime = 0;
    el.play().catch(() => {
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
