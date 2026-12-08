import { cn } from '@/shared/lib/utils';

type AnimatedSuccessCheckSize = 'sm' | 'md' | 'lg';

interface AnimatedSuccessCheckProps {
  size?: AnimatedSuccessCheckSize;
  className?: string;
}

const SIZE_CLASSES: Record<AnimatedSuccessCheckSize, string> = {
  sm: 'size-5',
  md: 'size-9',
  lg: 'size-14',
};

/**
 * Kinetic emerald completion checkmark with ripple ring and stroke-draw animation.
 */
export function AnimatedSuccessCheck({ size = 'md', className }: AnimatedSuccessCheckProps) {
  return (
    <span
      className={cn('relative inline-flex shrink-0 items-center justify-center', SIZE_CLASSES[size], className)}
      aria-hidden="true"
    >
      <svg viewBox="0 0 54 54" className="h-full w-full overflow-visible">
        <circle
          cx="27"
          cy="27"
          r="24"
          fill="none"
          stroke="#10b981"
          strokeWidth="1.5"
          className="success-check-ripple"
        />
        <circle
          cx="27"
          cy="27"
          r="24"
          fill="rgba(16, 185, 129, 0.12)"
          stroke="#10b981"
          strokeWidth="2.4"
          strokeLinecap="round"
          className="success-check-circle"
        />
        <path
          d="M16.5 27.5L23.5 34.5L38 19.5"
          fill="none"
          stroke="#34d399"
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          className="success-check-path"
        />
      </svg>
    </span>
  );
}
