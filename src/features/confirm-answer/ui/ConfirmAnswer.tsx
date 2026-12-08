'use client';

import { useEffect, useRef, useState } from 'react';
import { CheckIcon, PauseIcon, PlayIcon } from 'lucide-react';
import type { TranscriptStatus } from '@/entities/answer';
import type { Polarity } from '@/entities/interview';
import { useT } from '@/shared/i18n';
import { cn, formatDurationMmSs } from '@/shared/lib/utils';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Spinner } from '@/shared/ui/spinner';

interface ConfirmAnswerProps {
  locale: string;
  title?: string;
  transcript: string | null;
  transcriptStatus?: TranscriptStatus;
  emptyTranscriptText?: string;
  polarity: Polarity | null;
  polarityLabel: string | null;
  audioSrc?: string | null;
  audioDurationMs?: number | null;
  onKeep: () => void;
  onChange: () => void;
}

const CONFIRM_TRANSCRIPT_COLLAPSE_THRESHOLD = 160;

function ConfirmAnswerAudioPlayer({
  audioSrc,
  audioDurationMs,
  playLabel,
  stopLabel,
  errorLabel,
}: {
  audioSrc: string;
  audioDurationMs: number | null;
  playLabel: string;
  stopLabel: string;
  errorLabel: string;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [playbackError, setPlaybackError] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [measuredDurationMs, setMeasuredDurationMs] = useState<number>(0);

  useEffect(() => {
    return () => {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audioRef.current = null;
      }
    };
  }, [audioSrc]);

  function handleToggleAudio() {
    if (isPlayingAudio && audioRef.current) {
      audioRef.current.pause();
      setIsPlayingAudio(false);
      return;
    }

    if (audioRef.current) {
      audioRef.current.pause();
    }

    setPlaybackError(false);
    const audio = new Audio(audioSrc);
    audio.preload = 'auto';
    audioRef.current = audio;

    audio.addEventListener('loadedmetadata', () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        setMeasuredDurationMs(Math.round(audio.duration * 1000));
      }
    });
    audio.addEventListener('timeupdate', () => {
      setElapsedMs(Math.round(audio.currentTime * 1000));
    });
    audio.addEventListener('ended', () => {
      setIsPlayingAudio(false);
      setElapsedMs(0);
    });
    audio.addEventListener('error', () => {
      setIsPlayingAudio(false);
      setPlaybackError(true);
    });

    setIsPlayingAudio(true);
    void audio.play().catch(() => {
      setIsPlayingAudio(false);
      setPlaybackError(true);
    });
  }

  const effectiveTotalMs = measuredDurationMs > 0 ? measuredDurationMs : (audioDurationMs ?? 0);

  return (
    <div className="flex flex-col gap-1.5 border-t border-white/[0.08] pt-2.5">
      <div className="flex items-center justify-between gap-3">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          className="border border-white/[0.08] bg-white/[0.08] text-white hover:bg-white/[0.14]"
          onClick={handleToggleAudio}
        >
          {isPlayingAudio ? (
            <PauseIcon data-icon="inline-start" aria-hidden="true" />
          ) : (
            <PlayIcon data-icon="inline-start" aria-hidden="true" />
          )}
          {isPlayingAudio ? stopLabel : playLabel}
        </Button>

        <span className="font-mono text-xs tabular-nums text-muted-foreground">
          {formatDurationMmSs(elapsedMs)}
          {effectiveTotalMs > 0 ? ` / ${formatDurationMmSs(effectiveTotalMs)}` : ''}
        </span>
      </div>
      {playbackError ? <p className="text-xs text-destructive">{errorLabel}</p> : null}
    </div>
  );
}

export function ConfirmAnswer({
  locale,
  title,
  transcript,
  transcriptStatus = 'none',
  emptyTranscriptText,
  polarity,
  polarityLabel,
  audioSrc = null,
  audioDurationMs = null,
  onKeep,
  onChange,
}: ConfirmAnswerProps) {
  const t = useT(locale);
  const trimmed = transcript?.trim() ?? '';
  const hasTranscript = trimmed.length > 0;
  const textRef = useRef<HTMLParagraphElement | null>(null);

  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const el = textRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      if (!expanded) {
        setOverflows(el.scrollHeight > el.clientHeight + 2);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [expanded, trimmed]);

  const isLongTranscript =
    hasTranscript && (overflows || trimmed.length > CONFIRM_TRANSCRIPT_COLLAPSE_THRESHOLD);

  return (
    <div className="flex flex-col gap-4 py-2 text-left">
      <h2 className="text-left text-base font-medium text-foreground">{title ?? t.confirmTitle}</h2>

      <div className="flex flex-col gap-2.5 rounded-2xl border border-white/[0.09] bg-[#191A1E]/90 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.05)]">
        <div className={cn('text-left', expanded && 'max-h-[46dvh] overflow-y-auto pr-1')}>
          {hasTranscript ? (
            <p
              ref={textRef}
              className={cn(
                'text-sm leading-relaxed italic text-foreground',
                !expanded && 'line-clamp-3',
              )}
            >
              {`“${trimmed}”`}
            </p>
          ) : transcriptStatus === 'pending' ? (
            <p className="flex items-center gap-2 text-sm leading-relaxed text-muted-foreground">
              <Spinner className="size-3.5" aria-hidden="true" />
              <span>{t.transcriptPending}</span>
            </p>
          ) : transcriptStatus === 'failed' ? (
            <p className="text-sm leading-relaxed text-amber-400/90">{t.transcriptFailed}</p>
          ) : (
            <p className="text-sm leading-relaxed italic text-foreground">
              {emptyTranscriptText ?? t.noSpeechDetected}
            </p>
          )}
        </div>

        {isLongTranscript ? (
          <div className="flex justify-start pt-0.5">
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="text-xs font-medium text-foreground underline underline-offset-4 hover:text-muted-foreground"
            >
              {expanded ? t.showLessAnswer : t.showMoreAnswer}
            </button>
          </div>
        ) : null}

        {audioSrc ? (
          <ConfirmAnswerAudioPlayer
            key={audioSrc}
            audioSrc={audioSrc}
            audioDurationMs={audioDurationMs}
            playLabel={t.playAudio}
            stopLabel={t.stopAudio}
            errorLabel={t.audioPlaybackError}
          />
        ) : null}

        {polarity && polarityLabel ? (
          <div className="flex justify-start pt-0.5">
            <Badge variant={polarity === 'positive' ? 'default' : 'secondary'} className="gap-1">
              <span>{t.understoodAs}</span>
              <span>{polarityLabel}</span>
              <CheckIcon className="size-3" aria-hidden="true" />
            </Badge>
          </div>
        ) : null}
      </div>

      <div className="flex flex-col gap-2.5 pt-1">
        <Button
          type="button"
          size="lg"
          className="h-12 w-full rounded-xl bg-white text-slate-950 hover:bg-white/90"
          onClick={onKeep}
        >
          {t.keepIt}
        </Button>
        <Button
          type="button"
          size="lg"
          variant="secondary"
          className="h-12 w-full rounded-xl border border-white/[0.08] bg-white/[0.08] text-white hover:bg-white/[0.14]"
          onClick={onChange}
        >
          {t.changeIt}
        </Button>
      </div>
    </div>
  );
}
