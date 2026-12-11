import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

type ShelterSize = 'sm' | 'md' | 'lg';
type ShelterTone = 'neutral' | 'sky' | 'success' | 'warning' | 'danger';

interface SkeuomorphicShelterProps {
  children: ReactNode;
  size?: ShelterSize;
  tone?: ShelterTone;
  className?: string;
  style?: CSSProperties;
}

const SIZE_CLASSES: Record<ShelterSize, string> = {
  sm: 'size-8 rounded-[10px]',
  md: 'size-10 rounded-[12px]',
  lg: 'size-12 rounded-[14px]',
};

const TONE_CLASSES: Record<ShelterTone, string> = {
  neutral:
    'border-white/10 bg-linear-to-b from-[oklch(0.29_0.025_262)] via-[oklch(0.21_0.02_262)] to-[oklch(0.15_0.015_262)] text-[oklch(0.96_0.003_280)]',
  sky: 'border-sky-400/30 bg-linear-to-b from-[oklch(0.28_0.065_255)] via-[oklch(0.21_0.05_255)] to-[oklch(0.15_0.035_255)] text-sky-300',
  success:
    'border-emerald-400/30 bg-linear-to-b from-[oklch(0.3_0.06_168)] via-[oklch(0.22_0.045_168)] to-[oklch(0.16_0.03_168)] text-emerald-300',
  warning:
    'border-amber-400/30 bg-linear-to-b from-[oklch(0.3_0.06_75)] via-[oklch(0.22_0.045_75)] to-[oklch(0.16_0.03_75)] text-amber-300',
  danger:
    'border-red-400/30 bg-linear-to-b from-[oklch(0.28_0.075_24)] via-[oklch(0.2_0.055_24)] to-[oklch(0.15_0.035_24)] text-red-300',
};

/**
 * Recessed dark skeuomorphic squircle housing (concave inner bowl depth) for
 * leading numbering, avatars, brand marks, and progress indicators.
 */
export function SkeuomorphicShelter({
  children,
  size = 'md',
  tone = 'neutral',
  className,
  style,
}: SkeuomorphicShelterProps) {
  return (
    <div
      data-slot="skeuomorphic-shelter"
      data-hold-impact="shelter"
      style={style}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center border text-xs font-semibold tabular-nums select-none',
        'shadow-[inset_0_2px_5px_oklch(0_0_0/78%),inset_0_-1px_1px_oklch(1_0_0/8%),0_1px_0_oklch(1_0_0/6%)]',
        SIZE_CLASSES[size],
        TONE_CLASSES[tone],
        className,
      )}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-[1px] rounded-[inherit] bg-gradient-to-b from-white/[0.06] via-transparent to-black/30"
      />
      <span className="relative z-[1] inline-flex items-center justify-center">{children}</span>
    </div>
  );
}
