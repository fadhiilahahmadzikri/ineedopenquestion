import type { ReactNode } from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { COUNTER_BADGE_LIMITS } from '@/shared/config';
import { cn, formatCounterBadge } from '@/shared/lib/utils';

const counterBadgeVariants = cva(
  'inline-flex shrink-0 items-center justify-center rounded-full font-bold leading-none tabular-nums tracking-tight select-none',
  {
    variants: {
      tone: {
        emerald: 'bg-emerald-500 text-zinc-950 dark:bg-emerald-500 dark:text-zinc-950',
        destructive: 'bg-destructive text-white dark:bg-destructive dark:text-white',
        neutral: 'bg-foreground text-background',
      },
      position: {
        corner:
          'pointer-events-none absolute -top-1.5 -right-1.5 z-10 h-[18px] min-w-[18px] px-1 text-[10px] ring-2 ring-background shadow-sm animate-in zoom-in-75 duration-150',
        inline: 'h-5 min-w-5 px-1.5 text-[11px]',
      },
    },
    defaultVariants: {
      tone: 'emerald',
      position: 'corner',
    },
  },
);

export type CounterBadgeTone = NonNullable<VariantProps<typeof counterBadgeVariants>['tone']>;

export interface CounterBadgeProps {
  count: number;
  maxCount?: number;
  tone?: CounterBadgeTone;
  position?: 'corner' | 'inline';
  decorative?: boolean;
  className?: string;
}

/**
 * WhatsApp-style capped numerical counter badge (`1`..`99`, `99+`).
 * Renders nothing when `count <= 0`.
 */
export function CounterBadge({
  count,
  maxCount = COUNTER_BADGE_LIMITS.DEFAULT_MAX_COUNT,
  tone = 'emerald',
  position = 'corner',
  decorative = position === 'corner',
  className,
}: CounterBadgeProps) {
  const summary = formatCounterBadge(count, maxCount);
  if (!summary.displayCount) return null;

  return (
    <span
      data-slot="counter-badge"
      data-count={summary.count}
      data-capped={summary.isCapped ? 'true' : undefined}
      aria-hidden={decorative ? 'true' : undefined}
      className={cn(counterBadgeVariants({ tone, position }), className)}
    >
      {summary.displayCount}
    </span>
  );
}

interface CounterBadgeAnchorProps {
  children: ReactNode;
  count: number;
  maxCount?: number;
  tone?: CounterBadgeTone;
  className?: string;
  badgeClassName?: string;
}

/**
 * Unclipped positioning host for floating a `CounterBadge` on the top-right corner of
 * buttons or icon links whose root applies `overflow-hidden` bevel clipping.
 */
export function CounterBadgeAnchor({
  children,
  count,
  maxCount = COUNTER_BADGE_LIMITS.DEFAULT_MAX_COUNT,
  tone = 'emerald',
  className,
  badgeClassName,
}: CounterBadgeAnchorProps) {
  return (
    <span className={cn('relative inline-flex shrink-0', className)}>
      {children}
      <CounterBadge
        count={count}
        maxCount={maxCount}
        tone={tone}
        position="corner"
        className={badgeClassName}
      />
    </span>
  );
}
