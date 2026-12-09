import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

interface MilestoneTreeItemProps {
  shelter: ReactNode;
  children: ReactNode;
  isFirst?: boolean;
  isLast?: boolean;
  hasError?: boolean;
  className?: string;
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
}: MilestoneTreeItemProps) {
  return (
    <div
      data-slot="milestone-tree-item"
      className={cn(
        'relative flex items-stretch gap-3.5 px-3.5 py-3 transition-colors sm:px-4 sm:py-3.5',
        'hover:bg-accent/35',
        hasError && 'ring-1 ring-inset ring-destructive/40',
        className,
      )}
    >
      <div className="relative flex w-10 shrink-0 flex-col items-center justify-center">
        {!isFirst ? (
          <span
            aria-hidden="true"
            className="absolute top-0 bottom-1/2 left-1/2 w-[1.5px] -translate-x-1/2 bg-gradient-to-b from-border/50 to-border/90"
          />
        ) : null}
        {!isLast ? (
          <span
            aria-hidden="true"
            className="absolute top-1/2 bottom-0 left-1/2 w-[1.5px] -translate-x-1/2 bg-gradient-to-b from-border/90 to-border/50"
          />
        ) : null}
        <div className="relative z-[1]">{shelter}</div>
      </div>

      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
