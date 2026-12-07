'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { RotateCcwIcon, SkipForwardIcon, Volume2Icon } from 'lucide-react';
import { useT } from '@/shared/i18n';
import { formatDurationMmSs } from '@/shared/lib/utils';
import { Button } from '@/shared/ui/button';

interface QuestionAudioPlayerProps {
  src: string;
  locale: string;
  onReadyToAnswer: () => void;
}

type AudioPhase = 'playing' | 'paused' | 'ended' | 'blocked' | 'error';

export function QuestionAudioPlayer({ src, locale, onReadyToAnswer }: QuestionAudioPlayerProps) {
  const t = useT(locale);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const readyFiredRef = useRef(false);
  const onReadyRef = useRef(onReadyToAnswer);

  const [phase, setPhase] = useState<AudioPhase>('playing');
  const [currentMs, setCurrentMs] = useState(0);
  const [durationMs, setDurationMs] = useState(0);

  useEffect(() => {
    onReadyRef.current = onReadyToAnswer;
  });

  const fireReadyOnce = useCallback(() => {
    if (readyFiredRef.current) return;
    readyFiredRef.current = true;
    onReadyRef.current();
  }, []);

  const attemptPlay = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    setPhase('playing');
    el.play().catch((err: unknown) => {
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError') {
        setPhase('blocked');
      } else {
        setPhase('error');
      }
    });
  }, []);

  useEffect(() => {
    readyFiredRef.current = false;
    const el = audioRef.current;
    const timer = window.setTimeout(() => {
      attemptPlay();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      el?.pause();
    };
  }, [attemptPlay, src]);

  function handleReplay() {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    setCurrentMs(0);
    attemptPlay();
  }

  function handleSkip() {
    const el = audioRef.current;
    if (el) {
      el.pause();
    }
    setPhase('ended');
    fireReadyOnce();
  }

  const percent = durationMs > 0 ? Math.min(100, Math.round((currentMs / durationMs) * 100)) : 0;

  return (
    <div className="w-full max-w-sm rounded-xl border border-border/80 bg-card/80 p-3.5 text-left">
      <audio
        ref={audioRef}
        src={src}
        preload="auto"
        onTimeUpdate={(e) => {
          setCurrentMs(Math.round(e.currentTarget.currentTime * 1000));
        }}
        onLoadedMetadata={(e) => {
          if (Number.isFinite(e.currentTarget.duration)) {
            setDurationMs(Math.round(e.currentTarget.duration * 1000));
          }
        }}
        onEnded={() => {
          setPhase('ended');
          fireReadyOnce();
        }}
        onError={() => {
          setPhase('error');
        }}
      />

      {phase === 'blocked' ? (
        <div className="flex flex-col gap-2.5">
          <p className="text-xs text-muted-foreground">{t.audioAutoplayBlockedHint}</p>
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              className="min-h-10 flex-1"
              onClick={attemptPlay}
            >
              <Volume2Icon data-icon="inline-start" aria-hidden="true" />
              {t.playQuestionAudio}
            </Button>
            <Button type="button" size="sm" variant="ghost" className="min-h-10" onClick={handleSkip}>
              {t.answerWithoutAudio}
            </Button>
          </div>
        </div>
      ) : phase === 'error' ? (
        <div className="flex flex-col gap-2.5">
          <p className="text-xs text-destructive">{t.audioLoadErrorHint}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" size="sm" variant="outline" className="min-h-10" onClick={attemptPlay}>
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t.retryAudio}
            </Button>
            <Button type="button" size="sm" variant="secondary" className="min-h-10" onClick={handleSkip}>
              {t.answerWithoutAudio}
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-medium text-foreground">
              <Volume2Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
              <span>{phase === 'playing' ? t.listeningQuestionAudio : t.playQuestionAudio}</span>
            </div>
            <span className="font-mono tabular-nums text-muted-foreground">
              {formatDurationMmSs(currentMs)}
              {durationMs > 0 ? ` / ${formatDurationMmSs(durationMs)}` : ''}
            </span>
          </div>

          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-foreground transition-[width] duration-150"
              style={{ width: `${percent}%` }}
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-9 px-2.5 text-xs"
              onClick={handleReplay}
            >
              <RotateCcwIcon data-icon="inline-start" aria-hidden="true" />
              {t.replayQuestionAudio}
            </Button>
            {phase === 'playing' ? (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="h-9 px-2.5 text-xs text-muted-foreground"
                onClick={handleSkip}
              >
                <SkipForwardIcon data-icon="inline-start" aria-hidden="true" />
                {t.skipQuestionAudio}
              </Button>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
