'use client';

import { cn, formatRemainingDurationLabel } from '@/shared/lib/utils';
import { AnimatedSuccessCheck } from '@/shared/ui/animated-success-check';

export type RecordingProgressPhase = 'recording' | 'completing_check' | 'completing_message';

interface RecordingProgressBarProps {
  elapsedMs: number;
  totalDurationMs: number;
  locale: string;
  phase?: RecordingProgressPhase;
  thankYouLabel: string;
  className?: string;
}

/**
 * Duration-scoped recording progress bar inside the voice recording drawer.
 * Displays remaining duration (`jam`, `menit`, or `detik`), then plays the
 * checkmark draw -> slide right -> thank-you message choreography upon completion.
 */
export function RecordingProgressBar({
  elapsedMs,
  totalDurationMs,
  locale,
  phase = 'recording',
  thankYouLabel,
  className,
}: RecordingProgressBarProps) {
  const safeTotalMs = Math.max(1000, totalDurationMs);
  const isCompleting = phase === 'completing_check' || phase === 'completing_message';
  const progressPct = isCompleting
    ? 100
    : Math.min(100, Math.max(0, (elapsedMs / safeTotalMs) * 100));
  const remainingMs = Math.max(0, safeTotalMs - elapsedMs);
  const remainingLabel = formatRemainingDurationLabel(remainingMs, locale);

  return (
    <div
      role="progressbar"
      aria-label={isCompleting ? thankYouLabel : remainingLabel}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progressPct)}
      aria-valuetext={phase === 'completing_message' ? thankYouLabel : remainingLabel}
      data-slot="recording-progress-bar"
      data-phase={phase}
      className={cn(
        'relative flex h-11 w-full items-center overflow-hidden rounded-xl border border-white/12 bg-[#0b0e16] px-3.5 shadow-[inset_0_2px_5px_rgba(0,0,0,0.82),0_1px_0_rgba(255,255,255,0.05)]',
        className,
      )}
    >
      <div
        data-slot="recording-progress-fill"
        style={{ width: `${progressPct}%` }}
        className={cn(
          'pointer-events-none absolute inset-y-0 left-0 transition-[width] ease-linear motion-reduce:transition-none',
          isCompleting
            ? 'bg-emerald-500/14 duration-200'
            : 'bg-gradient-to-r from-white/12 via-white/18 to-white/24 duration-300',
          !isCompleting && progressPct > 0 && progressPct < 100 && 'border-r border-white/25',
        )}
      />

      {phase === 'recording' ? (
        <div className="relative z-10 flex h-full w-full items-center justify-center">
          <span className="truncate text-xs font-medium tracking-wide text-zinc-100 tabular-nums drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
            {remainingLabel}
          </span>
        </div>
      ) : (
        <div className="relative z-10 flex h-full w-full items-center">
          <span
            className={cn(
              'mr-auto truncate pr-9 text-xs font-medium text-emerald-100 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none sm:text-sm',
              phase === 'completing_message'
                ? 'translate-x-0 opacity-100'
                : 'pointer-events-none -translate-x-3 opacity-0',
            )}
          >
            {thankYouLabel}
          </span>

          <span
            data-slot="recording-check-indicator"
            className={cn(
              'absolute top-1/2 flex size-7 -translate-y-1/2 items-center justify-center rounded-full border border-emerald-400/35 bg-emerald-500/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition-[left,transform] duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none',
              phase === 'completing_message'
                ? 'left-[calc(100%-1.75rem)] translate-x-0'
                : 'left-1/2 -translate-x-1/2',
            )}
          >
            <AnimatedSuccessCheck size="sm" />
          </span>
        </div>
      )}
    </div>
  );
}
