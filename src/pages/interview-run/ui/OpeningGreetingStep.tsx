'use client';

import { useMemo, useRef } from 'react';
import { ArrowRightIcon, RotateCcwIcon, Volume2Icon } from 'lucide-react';
import { usePromptAudio } from '@/features/play-question-audio';
import { OPENING_GREETING_ID } from '@/shared/config';
import { useT } from '@/shared/i18n';
import { parseSrtCues, type TimedSrtWord } from '@/shared/lib/stt';
import { Button } from '@/shared/ui/button';
import { RetroGhostMascot, buildGhostExternalBubble } from '@/shared/ui/retro-ghost';
import { Spinner } from '@/shared/ui/spinner';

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

  const activeBubble = useMemo(
    () =>
      buildGhostExternalBubble({
        cues: srtCues,
        currentTimeSec: promptAudio.currentTimeSec,
        irWords: openingAudioWords,
        fallbackText: trimmedMessage,
        isPlaying: isAudiblePlaying,
      }),
    [isAudiblePlaying, openingAudioWords, promptAudio.currentTimeSec, srtCues, trimmedMessage],
  );

  const waitingSleep = Boolean(
    openingAudioSrc &&
      !promptAudio.isPlaying &&
      !promptAudio.hasCompletedOnce &&
      !promptAudio.playbackBlocked &&
      !promptAudio.loadFailed &&
      !promptAudio.loadStalled,
  );

  const hasOpeningAudio = Boolean(openingAudioSrc);
  const canContinue =
    !hasOpeningAudio ||
    promptAudio.loadFailed ||
    promptAudio.loadStalled ||
    (promptAudio.hasCompletedOnce && !promptAudio.isPlaying);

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
        decoyEnabled={!isAudiblePlaying}
        wanderEnabled={!isAudiblePlaying}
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

      {hasOpeningAudio ? (
        <div className="flex flex-col items-center gap-2">
          {promptAudio.loadFailed || promptAudio.loadStalled ? (
            <>
              <p className="max-w-xs text-xs text-amber-300/90">
                {promptAudio.loadFailed ? t.audioLoadErrorHint : t.audioLoadingStalledHint}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={promptAudio.replayAudio}
                className="min-h-11 gap-2 rounded-full border-white/20 bg-white/10 px-4 text-white hover:bg-white/15 hover:text-white"
              >
                <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                {t.retryAudio}
              </Button>
            </>
          ) : !canContinue && promptAudio.playbackBlocked ? (
            <>
              <p className="max-w-xs text-xs text-white/75">{t.openingAutoplayBlockedHint}</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={promptAudio.replayAudio}
                className="min-h-11 gap-2 rounded-full border-white/20 bg-white/10 px-4 text-white hover:bg-white/15 hover:text-white"
              >
                <Volume2Icon className="size-4" aria-hidden="true" />
                {t.openingPlayAudio}
              </Button>
            </>
          ) : !canContinue ? (
            <div
              role="status"
              aria-live="polite"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-4 text-xs font-medium text-white/80"
            >
              <Spinner className="size-3.5 text-white/80" />
              <span>{t.openingListeningAudio}</span>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={promptAudio.replayAudio}
              className="min-h-11 gap-2 rounded-full border-white/20 bg-white/10 px-4 text-white hover:bg-white/15 hover:text-white"
            >
              <RotateCcwIcon className="size-3.5" aria-hidden="true" />
              {t.openingReplayAudio}
            </Button>
          )}
        </div>
      ) : null}

      {canContinue ? (
        <Button
          type="button"
          size="lg"
          onClick={() => {
            promptAudio.stopAudio();
            onContinue();
          }}
          className="min-h-12 w-full max-w-xs gap-2 rounded-full bg-white px-6 text-slate-950 shadow-sm hover:bg-white/90 animate-in fade-in-0 slide-in-from-bottom-2 duration-300"
        >
          {t.openingContinueLabel}
          <ArrowRightIcon className="size-4" aria-hidden="true" />
        </Button>
      ) : null}
    </main>
  );
}
