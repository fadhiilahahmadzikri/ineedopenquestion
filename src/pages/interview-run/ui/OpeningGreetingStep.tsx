'use client';

import { useMemo, useRef } from 'react';
import { ArrowRightIcon, RotateCcwIcon, SquareIcon, Volume2Icon } from 'lucide-react';
import { usePromptAudio } from '@/features/play-question-audio';
import { OPENING_GREETING_ID } from '@/shared/config';
import { useT } from '@/shared/i18n';
import {
  deriveCueWordsWithTimings,
  findActiveSrtCue,
  parseSrtCues,
  type TimedSrtWord,
} from '@/shared/lib/stt';
import { Button } from '@/shared/ui/button';
import { RetroGhostMascot } from '@/shared/ui/retro-ghost';

interface OpeningGreetingStepProps {
  locale: 'id-ID' | 'en-US';
  title?: string;
  message?: string;
  openingAudioSrc: string | null;
  openingAudioSrt?: string;
  openingAudioWords?: readonly TimedSrtWord[];
  onContinue: () => void;
}

/**
 * Full-stage pre-question welcome experience with animated mascot, synchronized SRT bubble,
 * opening audio playback controls, and an explicit button to enter Pertanyaan #1.
 */
export function OpeningGreetingStep({
  locale,
  title,
  message,
  openingAudioSrc,
  openingAudioSrt,
  openingAudioWords,
  onContinue,
}: OpeningGreetingStepProps) {
  const t = useT(locale);
  const ghostStripRef = useRef<HTMLDivElement | null>(null);

  const srtCues = useMemo(
    () => (openingAudioSrt ? parseSrtCues(openingAudioSrt) : []),
    [openingAudioSrt],
  );

  const promptAudio = usePromptAudio({
    src: openingAudioSrc,
    questionId: OPENING_GREETING_ID,
    autoPlay: true,
    onAutoEnded: () => {},
  });

  const isAudiblePlaying = promptAudio.isPlaying && promptAudio.currentTimeSec > 0;
  const trimmedTitle = title?.trim() || t.openingDefaultTitle;
  const trimmedMessage = message?.trim() || '';

  const activeBubble = useMemo(() => {
    if (!isAudiblePlaying) return null;
    if (srtCues.length > 0) {
      const cue = findActiveSrtCue(srtCues, promptAudio.currentTimeSec);
      if (!cue) return null;
      return {
        id: cue.index,
        text: cue.text,
        cueStartSec: cue.startSec,
        cueEndSec: cue.endSec,
        words: deriveCueWordsWithTimings(cue, openingAudioWords),
        currentTimeSec: promptAudio.currentTimeSec,
      };
    }
    return trimmedMessage ? { id: 'opening-fallback', text: trimmedMessage } : null;
  }, [isAudiblePlaying, openingAudioWords, promptAudio.currentTimeSec, srtCues, trimmedMessage]);

  const waitingSleep = Boolean(
    openingAudioSrc &&
      !promptAudio.isPlaying &&
      !promptAudio.hasCompletedOnce &&
      !promptAudio.playbackBlocked &&
      !promptAudio.loadFailed,
  );

  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 px-3 pb-6 text-center">
      <div
        ref={ghostStripRef}
        data-slot="opening-ghost-strip"
        className="relative h-48 w-full max-w-md shrink-0 sm:h-56"
        aria-hidden="true"
      />

      <RetroGhostMascot
        confinement="strip"
        anchorRef={ghostStripRef}
        decoyEnabled={false}
        wanderEnabled={false}
        enableBubble={Boolean(openingAudioSrc || activeBubble)}
        externalBubble={activeBubble}
        voiceReactive={isAudiblePlaying}
        waitingSleep={waitingSleep}
        voiceLevel={0}
        elevatedOverlay={false}
        size={{ mobile: 204, desktop: 236 }}
        ariaLabel="Maskot sambutan pembuka"
      />

      <div className="flex max-w-md flex-col items-center gap-2">
        <h1 className="font-heading text-xl font-semibold tracking-tight text-white sm:text-2xl">
          {trimmedTitle}
        </h1>
        {trimmedMessage ? (
          <p className="text-sm leading-relaxed whitespace-pre-wrap text-white/80 sm:text-base">
            {trimmedMessage}
          </p>
        ) : null}
      </div>

      {openingAudioSrc ? (
        <div className="flex flex-col items-center gap-2">
          {promptAudio.loadFailed ? (
            <p className="max-w-xs text-xs text-amber-300/90">{t.audioLoadErrorHint}</p>
          ) : promptAudio.playbackBlocked ? (
            <p className="max-w-xs text-xs text-white/75">{t.openingAutoplayBlockedHint}</p>
          ) : null}

          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={promptAudio.toggleOrReplay}
            className="min-h-11 gap-2 rounded-full border-white/20 bg-white/10 px-4 text-white hover:bg-white/15 hover:text-white"
          >
            {promptAudio.isPlaying ? (
              <>
                <SquareIcon className="size-3.5" aria-hidden="true" />
                {t.openingStopAudio}
              </>
            ) : promptAudio.playbackBlocked ? (
              <>
                <Volume2Icon className="size-4" aria-hidden="true" />
                {t.openingPlayAudio}
              </>
            ) : (
              <>
                <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                {t.openingReplayAudio}
              </>
            )}
          </Button>
        </div>
      ) : null}

      <Button
        type="button"
        size="lg"
        onClick={() => {
          promptAudio.stopAudio();
          onContinue();
        }}
        className="min-h-12 w-full max-w-xs gap-2 rounded-full bg-white px-6 text-slate-950 shadow-sm hover:bg-white/90"
      >
        {t.openingContinueLabel}
        <ArrowRightIcon className="size-4" aria-hidden="true" />
      </Button>
    </main>
  );
}
