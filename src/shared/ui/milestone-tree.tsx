import type { CSSProperties, ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

interface MilestoneTreeItemProps {
  shelter: ReactNode;
  children: ReactNode;
  isFirst?: boolean;
  isLast?: boolean;
  hasError?: boolean;
  className?: string;
  style?: CSSProperties;
}

/**
 * Connects vertically stacked entities with a hairline milestone spine centered
 * behind each row's leading squircle shelter.
 */
export function MilestoneTreeItem({
  shelter,
  children,
  isFirst = false,
  isLast = false,
  hasError = false,
  className,
  style,
}: MilestoneTreeItemProps) {
  return (
    <div
      data-slot="milestone-tree-item"
      style={style}
      className={cn(
        'relative flex items-stretch gap-3.5 px-3.5 py-0 transition-colors sm:px-4',
        'hover:bg-accent/35',
        hasError && 'ring-1 ring-inset ring-destructive/40',
        className,
      )}
    >
      <div className="relative flex w-10 shrink-0 flex-col items-center justify-center py-3 sm:py-3.5">
        {!isFirst ? (
          <span
            aria-hidden="true"
            data-hold-impact="spine"
            className="pointer-events-none absolute -top-px bottom-1/2 left-1/2 z-[1] w-[1.5px] -translate-x-1/2 bg-border transition-colors"
          />
        ) : null}
        {!isLast ? (
          <span
            aria-hidden="true"
            data-hold-impact="spine"
            className="pointer-events-none absolute top-1/2 -bottom-px left-1/2 z-[1] w-[1.5px] -translate-x-1/2 bg-border transition-colors"
          />
        ) : null}
        <div className="relative z-[2] rounded-xl bg-card">{shelter}</div>
      </div>

      <div className="min-w-0 flex-1 py-3 sm:py-3.5">{children}</div>
    </div>
  );
}
