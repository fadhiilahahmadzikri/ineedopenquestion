'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import { ExternalLinkIcon, RotateCcwIcon, SquareIcon, Volume2Icon } from 'lucide-react';
import { SocialPlatformLogo, type SocialLinkRecord } from '@/entities/social-link';
import { usePromptAudio } from '@/features/play-question-audio';
import { PUBLIC_SOUND_ASSETS } from '@/shared/config';
import { getHtmlLang, useT } from '@/shared/i18n';
import {
  deriveCueWordsWithTimings,
  findActiveSrtCue,
  parseSrtCues,
  type TimedSrtWord,
} from '@/shared/lib/stt';
import { cn } from '@/shared/lib/utils';
import { AnimatedSuccessCheck } from '@/shared/ui/animated-success-check';
import { Button, buttonVariants } from '@/shared/ui/button';
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from '@/shared/ui/card';
import { RetroGhostMascot } from '@/shared/ui/retro-ghost';

interface InterviewCompleteClientProps {
  locale: 'id-ID' | 'en-US';
  title: string;
  message: string;
  closingAudioSrc: string | null;
  closingSrt?: string;
  closingWords?: TimedSrtWord[];
  actionLabel?: string;
  actionUrl?: string;
  socialLinks?: SocialLinkRecord[];
}

function isSafeHttpOrRelativeUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('/')) return trimmed;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

export function InterviewCompleteClient({
  locale,
  title,
  message,
  closingAudioSrc,
  closingSrt,
  closingWords,
  actionLabel,
  actionUrl,
  socialLinks = [],
}: InterviewCompleteClientProps) {
  const t = useT(locale);
  const mascotTriggeredRef = useRef(false);
  const [chimeDone, setChimeDone] = useState(false);

  const srtCues = useMemo(
    () => (closingSrt ? parseSrtCues(closingSrt) : []),
    [closingSrt],
  );

  const promptAudio = usePromptAudio({
    src: closingAudioSrc,
    questionId: 'end',
    autoPlay: false,
    onAutoEnded: () => {},
  });

  useEffect(() => {
    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (!reducedMotion) {
      try {
        void confetti({
          particleCount: 70,
          spread: 70,
          origin: { y: 0.45 },
          disableForReducedMotion: true,
        });
      } catch {
        // Ignore confetti failures in non-canvas environments.
      }
    }

    let chimeAudio: HTMLAudioElement | null = null;
    let disposed = false;

    const triggerClosingVoiceOnce = () => {
      if (disposed || mascotTriggeredRef.current) return;
      mascotTriggeredRef.current = true;
      setChimeDone(true);
    };

    try {
      chimeAudio = new Audio(PUBLIC_SOUND_ASSETS.INTERVIEW_COMPLETE);
      chimeAudio.volume = 0.7;
      chimeAudio.onended = triggerClosingVoiceOnce;
      chimeAudio.onerror = triggerClosingVoiceOnce;
      const playResult = chimeAudio.play();
      if (playResult && typeof playResult.then === 'function') {
        void playResult.catch(triggerClosingVoiceOnce);
      } else {
        triggerClosingVoiceOnce();
      }
    } catch {
      triggerClosingVoiceOnce();
    }

    const fallbackTimer = window.setTimeout(triggerClosingVoiceOnce, 1200);

    return () => {
      disposed = true;
      window.clearTimeout(fallbackTimer);
      if (chimeAudio) {
        chimeAudio.pause();
        chimeAudio.onended = null;
        chimeAudio.onerror = null;
      }
      try {
        confetti.reset();
      } catch {
        // Ignore in JSDOM tests.
      }
    };
  }, []);

  useEffect(() => {
    if (!chimeDone || !closingAudioSrc || promptAudio.isPlaying) return;
    promptAudio.toggleOrReplay();
    // Only auto-start closing speech once immediately after the chime finishes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chimeDone, closingAudioSrc]);

  const isAudiblePlaying = promptAudio.isPlaying && promptAudio.currentTimeSec > 0;

  const activeBubble = useMemo(() => {
    if (!isAudiblePlaying) return null;

    if (srtCues.length > 0) {
      const active = findActiveSrtCue(srtCues, promptAudio.currentTimeSec);
      if (!active) return null;
      return {
        id: active.index,
        text: active.text,
        cueStartSec: active.startSec,
        cueEndSec: active.endSec,
        words: deriveCueWordsWithTimings(active, closingWords),
        currentTimeSec: promptAudio.currentTimeSec,
      };
    }

    const clean = message.trim();
    return clean ? { id: 'closing-fallback', text: clean } : null;
  }, [closingWords, isAudiblePlaying, message, promptAudio.currentTimeSec, srtCues]);

  const transcriptText = useMemo(() => {
    if (srtCues.length === 0) return null;
    const joined = srtCues
      .map((cue) => cue.text.trim())
      .filter(Boolean)
      .join(' ');
    return joined || null;
  }, [srtCues]);

  const safeActionUrl = isSafeHttpOrRelativeUrl(actionUrl);
  const customCtaLabel = actionLabel?.trim();

  return (
    <div
      lang={getHtmlLang(locale)}
      className="flex flex-1 flex-col items-center justify-center py-6"
    >
      <Card className="w-full max-w-xl text-center">
        <CardHeader className="items-center gap-3 pb-2">
          <div className="flex justify-center">
            <AnimatedSuccessCheck size="lg" />
          </div>
          <CardTitle className="text-xl font-semibold sm:text-2xl">{title}</CardTitle>
          <p className="max-w-md text-sm leading-relaxed text-muted-foreground">{message}</p>
        </CardHeader>

        {closingAudioSrc ? (
          <CardContent className="flex flex-col items-center gap-4 pt-2">
            <RetroGhostMascot
              positioning="container"
              className="h-[256px] w-full rounded-xl border border-border/50 bg-[#060911]"
              confinement="strip"
              decoyEnabled={false}
              wanderEnabled={false}
              soundEnabled={!isAudiblePlaying}
              enableBubble
              externalBubble={activeBubble}
              voiceReactive={isAudiblePlaying}
              waitingSleep={!isAudiblePlaying && !promptAudio.hasCompletedOnce && !promptAudio.playbackBlocked && !promptAudio.loadFailed}
              voiceLevel={0}
              fogColorHex="#060911"
              size={{ mobile: 148, desktop: 168 }}
              ariaLabel="Maskot penutup wawancara"
            />

            <div className="flex flex-wrap items-center justify-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={promptAudio.toggleOrReplay}
              >
                {promptAudio.isPlaying ? (
                  <>
                    <SquareIcon className="size-3.5" aria-hidden="true" />
                    Hentikan Suara Penutup
                  </>
                ) : promptAudio.playbackBlocked ? (
                  <>
                    <Volume2Icon className="size-3.5" aria-hidden="true" />
                    Putar Suara Penutup
                  </>
                ) : (
                  <>
                    <RotateCcwIcon className="size-3.5" aria-hidden="true" />
                    Putar Ulang Pesan Penutup
                  </>
                )}
              </Button>
            </div>

            {transcriptText ? (
              <div className="w-full rounded-xl border border-border/60 bg-muted/25 px-4 py-3 text-left">
                <p className="mb-1 text-[11px] font-medium text-muted-foreground">
                  Transkrip Pesan Penutup
                </p>
                <p className="text-xs leading-relaxed text-foreground/90">{transcriptText}</p>
              </div>
            ) : null}
          </CardContent>
        ) : null}

        <CardFooter className="flex flex-col gap-4 pt-2">
          <p className="text-xs leading-relaxed text-muted-foreground">{t.doneLeavePageHint}</p>

          {customCtaLabel && safeActionUrl ? (
            safeActionUrl.startsWith('/') ? (
              <Link href={safeActionUrl} className={cn(buttonVariants(), 'h-11 w-full rounded-xl')}>
                {customCtaLabel}
              </Link>
            ) : (
              <a
                href={safeActionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={cn(buttonVariants(), 'h-11 w-full rounded-xl')}
              >
                {customCtaLabel}
                <ExternalLinkIcon data-icon="inline-end" aria-hidden="true" />
              </a>
            )
          ) : null}

          {socialLinks.length > 0 ? (
            <div className="w-full space-y-2.5 border-t border-border/60 pt-4 text-left">
              <p className="text-center text-xs font-medium text-muted-foreground">
                {t.doneSocialLinksHeading}
              </p>
              <div className="flex flex-col gap-2">
                {socialLinks.map((social) => {
                  const safeUrl = isSafeHttpOrRelativeUrl(social.url);
                  if (!safeUrl) return null;
                  return (
                    <a
                      key={social.id}
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex min-h-13 items-center justify-between gap-3 rounded-xl border border-border/70 bg-muted/25 px-3.5 py-2.5 transition-colors hover:border-border hover:bg-muted/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <SocialPlatformLogo
                          platformKey={social.platformKey}
                          className="size-9 rounded-lg"
                        />
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium text-foreground">
                            {social.title}
                          </p>
                          {social.subtitle ? (
                            <p className="truncate text-xs text-muted-foreground">
                              {social.subtitle}
                            </p>
                          ) : null}
                        </div>
                      </div>
                      <ExternalLinkIcon
                        className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-foreground"
                        aria-hidden="true"
                      />
                    </a>
                  );
                })}
              </div>
            </div>
          ) : null}
        </CardFooter>
      </Card>
    </div>
  );
}
