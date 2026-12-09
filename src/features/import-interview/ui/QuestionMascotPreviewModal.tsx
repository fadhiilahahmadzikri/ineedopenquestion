'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { PauseIcon, PlayIcon, RotateCcwIcon } from 'lucide-react';
import { validateQuestionAudioUrl } from '@/entities/interview';
import { API_ROUTES } from '@/shared/config';
import {
  deriveCueWordsWithTimings,
  findActiveSrtCue,
  parseSrtCues,
} from '@/shared/lib/stt';
import { ambientAudioSource, attachAudioElementAnalyser } from '@/shared/lib/voice';
import { Button } from '@/shared/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/shared/ui/dialog';
import { RetroGhostMascot } from '@/shared/ui/retro-ghost';

interface QuestionMascotPreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  audioUrl: string;
  srt: string;
  fallbackPrompt: string;
}

function ActivePreviewStage({
  audioUrl,
  srt,
  fallbackPrompt,
}: Omit<QuestionMascotPreviewModalProps, 'open' | 'onOpenChange'>) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [playbackError, setPlaybackError] = useState<string | null>(null);

  const validUrlResult = useMemo(() => validateQuestionAudioUrl(audioUrl.trim()), [audioUrl]);
  const cues = useMemo(() => parseSrtCues(srt), [srt]);

  useEffect(() => {
    if (!validUrlResult.ok) return undefined;

    const previewUrl = API_ROUTES.ADMIN_QUESTION_AUDIO_PREVIEW(validUrlResult.value);
    const el = new Audio(previewUrl);
    el.preload = 'auto';
    audioRef.current = el;

    let rafId: number | null = null;
    const stopTicker = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };
    const tick = () => {
      if (!el.paused) {
        setCurrentTimeSec(el.currentTime || 0);
        rafId = requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const handlePlay = () => {
      const graph = attachAudioElementAnalyser(el);
      if (graph) {
        analyserRef.current = graph.analyser;
        ambientAudioSource.setActive(graph.ctx, graph.analyser);
      }
      ambientAudioSource.resumeIfSuspended();
      setPlaybackError(null);
      setIsPlaying(true);
      setCurrentTimeSec(el.currentTime || 0);
      stopTicker();
      rafId = requestAnimationFrame(tick);
    };

    const handlePlaying = () => {
      const graph = attachAudioElementAnalyser(el);
      if (graph) {
        analyserRef.current = graph.analyser;
        ambientAudioSource.setActive(graph.ctx, graph.analyser);
      }
      ambientAudioSource.resumeIfSuspended();
      setCurrentTimeSec(el.currentTime || 0);
      stopTicker();
      rafId = requestAnimationFrame(tick);
    };

    const handleTimeUpdate = () => setCurrentTimeSec(el.currentTime || 0);

    const handlePause = () => {
      stopTicker();
      ambientAudioSource.clear(analyserRef.current);
      setIsPlaying(false);
    };

    const handleEnded = () => {
      stopTicker();
      ambientAudioSource.clear(analyserRef.current);
      setIsPlaying(false);
      setCurrentTimeSec(0);
    };

    const handleError = () => {
      stopTicker();
      ambientAudioSource.clear(analyserRef.current);
      setIsPlaying(false);
      setPlaybackError('Gagal memutar audio pratinjau.');
    };

    el.addEventListener('play', handlePlay);
    el.addEventListener('playing', handlePlaying);
    el.addEventListener('timeupdate', handleTimeUpdate);
    el.addEventListener('pause', handlePause);
    el.addEventListener('ended', handleEnded);
    el.addEventListener('error', handleError);

    void (el.play() as Promise<void> | undefined)?.catch(() => {
      setIsPlaying(false);
    });

    return () => {
      stopTicker();
      el.removeEventListener('play', handlePlay);
      el.removeEventListener('playing', handlePlaying);
      el.removeEventListener('timeupdate', handleTimeUpdate);
      el.removeEventListener('pause', handlePause);
      el.removeEventListener('ended', handleEnded);
      el.removeEventListener('error', handleError);
      ambientAudioSource.clear(analyserRef.current);
      analyserRef.current = null;
      el.pause();
      if (audioRef.current === el) {
        audioRef.current = null;
      }
    };
  }, [validUrlResult]);

  const handleTogglePlay = () => {
    const el = audioRef.current;
    if (!el) return;
    if (!el.paused) {
      el.pause();
      return;
    }
    el.currentTime = 0;
    setCurrentTimeSec(0);
    void (el.play() as Promise<void> | undefined)?.catch(() => {
      setPlaybackError('Browser menahan pemutaran audio.');
    });
  };

  const isAudiblePlaying = isPlaying && currentTimeSec > 0;

  const activeCue = useMemo(() => {
    if (!isAudiblePlaying) return null;

    if (cues.length > 0) {
      const cue = findActiveSrtCue(cues, currentTimeSec);
      if (!cue) return null;
      return {
        id: cue.index,
        text: cue.text,
        cueStartSec: cue.startSec,
        cueEndSec: cue.endSec,
        words: deriveCueWordsWithTimings(cue),
        currentTimeSec,
      };
    }

    const cleanFallback = fallbackPrompt.trim();
    return cleanFallback ? { id: 'fallback', text: cleanFallback } : null;
  }, [cues, currentTimeSec, fallbackPrompt, isAudiblePlaying]);

  const displayedError = !validUrlResult.ok ? validUrlResult.error.message : playbackError;

  return (
    <div className="flex flex-col items-center gap-4 pb-1">
      <RetroGhostMascot
        positioning="container"
        className="h-[304px] w-full"
        confinement="strip"
        decoyEnabled={false}
        wanderEnabled={false}
        enableBubble
        externalBubble={activeCue}
        voiceReactive={isAudiblePlaying}
        voiceLevel={0}
        fogColorHex="#060911"
        size={{ mobile: 164, desktop: 180 }}
        ariaLabel="Pratinjau maskot membacakan pertanyaan"
      />

      {displayedError ? <p className="text-xs text-destructive">{displayedError}</p> : null}

      <Button
        type="button"
        variant="secondary"
        size="default"
        className="min-h-10 gap-2"
        onClick={handleTogglePlay}
      >
        {isPlaying ? (
          <>
            <PauseIcon className="size-4" aria-hidden="true" />
            Jeda
          </>
        ) : currentTimeSec > 0 ? (
          <>
            <RotateCcwIcon className="size-4" aria-hidden="true" />
            Putar Ulang
          </>
        ) : (
          <>
            <PlayIcon className="size-4" aria-hidden="true" />
            Putar
          </>
        )}
      </Button>
    </div>
  );
}

export function QuestionMascotPreviewModal({
  open,
  onOpenChange,
  audioUrl,
  srt,
  fallbackPrompt,
}: QuestionMascotPreviewModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md" cardClassName="bg-[#060911] p-6 text-white ring-white/10">
        <DialogTitle className="sr-only">Pratinjau Maskot Pertanyaan</DialogTitle>
        {open ? (
          <ActivePreviewStage audioUrl={audioUrl} srt={srt} fallbackPrompt={fallbackPrompt} />
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
