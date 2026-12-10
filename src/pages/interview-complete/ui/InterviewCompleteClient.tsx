'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import confetti from 'canvas-confetti';
import { ExternalLinkIcon, RotateCcwIcon, SquareIcon, Volume2Icon } from 'lucide-react';
import { SocialPlatformLogo, type SocialLinkRecord } from '@/entities/social-link';
import { usePromptAudio } from '@/features/play-question-audio';
import { CreateOwnInterviewPrompt } from '@/features/start-interview';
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
  isAuthenticated?: boolean;
}

type RevealStage = 'checkmark' | 'heading' | 'details';

const CHECKMARK_DRAW_MS = 780;
const DETAILS_REVEAL_MS = 1120;
const CHIME_FALLBACK_MS = 1200;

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
  isAuthenticated = false,
}: InterviewCompleteClientProps) {
  const t = useT(locale);
  const mascotTriggeredRef = useRef(false);
  const closingStageRef = useRef<HTMLDivElement | null>(null);
  const [chimeDone, setChimeDone] = useState(false);
  const [revealStage, setRevealStage] = useState<RevealStage>('checkmark');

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
    let chimeAudio: HTMLAudioElement | null = null;
    let disposed = false;

    const triggerClosingVoiceOnce = () => {
      if (disposed || mascotTriggeredRef.current) return;
      mascotTriggeredRef.current = true;
      setChimeDone(true);
    };

    let chimeFallbackTimer: number | null = null;
    const startCelebrationAndChime = () => {
      if (disposed) return;
      setRevealStage('heading');

      try {
        void confetti({
          particleCount: 70,
          spread: 70,
          origin: { y: 0.45 },
          disableForReducedMotion: false,
        });
      } catch {
        // Ignore confetti failures in non-canvas environments.
      }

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

      chimeFallbackTimer = window.setTimeout(triggerClosingVoiceOnce, CHIME_FALLBACK_MS);
    };

    const headingTimer = window.setTimeout(startCelebrationAndChime, CHECKMARK_DRAW_MS);
    const detailsTimer = window.setTimeout(() => {
      if (!disposed) setRevealStage('details');
    }, DETAILS_REVEAL_MS);

    return () => {
      disposed = true;
      window.clearTimeout(headingTimer);
      window.clearTimeout(detailsTimer);
      if (chimeFallbackTimer !== null) {
        window.clearTimeout(chimeFallbackTimer);
      }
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
    if (revealStage !== 'details' || !chimeDone || !closingAudioSrc || promptAudio.isPlaying) return;
    promptAudio.toggleOrReplay();
    // Auto-start closing speech once details stage and completion chime finish.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chimeDone, closingAudioSrc, revealStage]);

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

  const safeActionUrl = isSafeHttpOrRelativeUrl(actionUrl);
  const customCtaLabel = actionLabel?.trim();
  const safeSocialLinks = useMemo(
    () =>
      socialLinks
        .map((social) => {
          const safeUrl = isSafeHttpOrRelativeUrl(social.url);
          return safeUrl ? { social, safeUrl } : null;
        })
        .filter((item): item is { social: SocialLinkRecord; safeUrl: string } => item !== null),
    [socialLinks],
  );

  const showHeading = revealStage === 'heading' || revealStage === 'details';
  const showDetails = revealStage === 'details';
  const hasFooterTray = showDetails && (Boolean(customCtaLabel && safeActionUrl) || safeSocialLinks.length > 0);

  return (
    <div
      lang={getHtmlLang(locale)}
      className="flex flex-1 flex-col items-center justify-center gap-4 py-6"
    >
      <div
        data-slot="complete-modal-shell"
        className="flex w-full max-w-md flex-col rounded-2xl bg-surface-tray p-1.5 text-card-foreground ring-1 ring-border/80 shadow-[var(--shadow-clerk-dialog)] transition-all duration-300 dark:ring-white/[0.06]"
      >
        <div
          data-slot="complete-modal-card"
          className="flex flex-col items-center gap-4 rounded-xl bg-card p-6 text-center ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] transition-all duration-300 dark:ring-white/[0.08]"
        >
          <div className="flex justify-center">
            <AnimatedSuccessCheck size="lg" />
          </div>

          {showHeading ? (
            <div className="complete-morph-enter flex flex-col items-center gap-1.5">
              <h1 className="font-heading text-xl font-semibold tracking-tight sm:text-2xl">
                {title}
              </h1>
              <p className="max-w-sm text-sm leading-relaxed text-muted-foreground">{message}</p>
            </div>
          ) : null}

          {showDetails && closingAudioSrc ? (
            <div className="animate-in fade-in duration-300 flex w-full flex-col items-center pt-1">
              <div
                data-slot="closing-mascot-terrain"
                className="relative flex w-full flex-col items-center rounded-xl border border-border/50 bg-[#060911] px-3 pt-4 pb-3"
              >
                <div
                  ref={closingStageRef}
                  data-slot="closing-ghost-strip"
                  aria-hidden="true"
                  className="h-44 w-full sm:h-48"
                />
                <div className="relative z-[70] mt-1 flex items-center justify-center">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={promptAudio.toggleOrReplay}
                    className="border border-white/15 bg-white/[0.06] text-slate-100 hover:bg-white/[0.12] hover:text-white"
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
              </div>
            </div>
          ) : null}
        </div>

        {hasFooterTray ? (
          <div
            data-slot="complete-modal-footer"
            className="complete-morph-enter flex flex-col gap-3 px-2.5 pt-3 pb-1.5"
          >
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

            {safeSocialLinks.length > 0 ? (
              <div className="w-full space-y-2 text-left">
                <p className="px-1 text-center text-xs font-medium text-muted-foreground">
                  {t.doneSocialLinksHeading}
                </p>
                <div className="flex flex-col gap-2">
                  {safeSocialLinks.map(({ social, safeUrl }, idx) => (
                    <a
                      key={social.id}
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ animationDelay: `${idx * 70}ms` }}
                      className="complete-morph-enter group flex min-h-13 items-center justify-between gap-3 rounded-xl bg-card px-3.5 py-2.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] transition-colors hover:bg-muted/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {showDetails ? (
        <div className="complete-morph-enter flex w-full max-w-md flex-col items-center gap-3 px-4 text-center">
          <CreateOwnInterviewPrompt
            locale={locale}
            isAuthenticated={isAuthenticated}
            className="max-w-xs"
          />
          <p className="text-xs leading-relaxed text-muted-foreground">{t.doneLeavePageHint}</p>
        </div>
      ) : null}

      {showDetails && closingAudioSrc ? (
        <RetroGhostMascot
          positioning="viewport"
          confinement="strip"
          anchorRef={closingStageRef}
          elevatedOverlay
          decoyEnabled={false}
          wanderEnabled={false}
          soundEnabled={!isAudiblePlaying}
          enableBubble
          externalBubble={activeBubble}
          voiceReactive={isAudiblePlaying}
          waitingSleep={
            !isAudiblePlaying &&
            !promptAudio.hasCompletedOnce &&
            !promptAudio.playbackBlocked &&
            !promptAudio.loadFailed
          }
          voiceLevel={0}
          fogColorHex="#060911"
          size={{ mobile: 180, desktop: 204 }}
          ariaLabel="Maskot penutup wawancara"
        />
      ) : null}
    </div>
  );
}
