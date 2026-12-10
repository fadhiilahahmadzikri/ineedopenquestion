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
    'border-white/10 bg-gradient-to-b from-[#232938] via-[#141822] to-[#090c12] text-zinc-100',
  sky: 'border-sky-400/30 bg-gradient-to-b from-[#132949] via-[#0c1a30] to-[#070f1d] text-sky-300',
  success:
    'border-emerald-400/30 bg-gradient-to-b from-[#133229] via-[#0c221c] to-[#071410] text-emerald-300',
  warning:
    'border-amber-400/30 bg-gradient-to-b from-[#332510] via-[#1f1609] to-[#120c05] text-amber-300',
  danger:
    'border-red-400/30 bg-gradient-to-b from-[#35171b] via-[#210d10] to-[#130709] text-red-300',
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
      style={style}
      className={cn(
        'relative inline-flex shrink-0 items-center justify-center border text-xs font-semibold tabular-nums select-none',
        'shadow-[inset_0_2px_5px_rgba(0,0,0,0.78),inset_0_-1px_1px_rgba(255,255,255,0.08),0_1px_0_rgba(255,255,255,0.06)]',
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
