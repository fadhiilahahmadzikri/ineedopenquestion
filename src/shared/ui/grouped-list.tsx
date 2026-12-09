'use client';

import * as React from 'react';
import { cn } from '@/shared/lib/utils';

const GroupedSectionContext = React.createContext(false);

interface GroupedSectionProps {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

function GroupedSection({
  title,
  description,
  action,
  children,
  className,
}: GroupedSectionProps) {
  const hasHeader = Boolean(title || description || action);

  return (
    <GroupedSectionContext.Provider value={true}>
      <section
        data-slot="grouped-section"
        className={cn(
          'overflow-hidden rounded-2xl bg-surface-tray ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)]',
          className,
        )}
      >
        {hasHeader && (
          <div className="flex flex-wrap items-end justify-between gap-3 px-4 pt-3.5 pb-3 sm:px-5 sm:pt-4 sm:pb-3.5">
            <div className="min-w-0 space-y-0.5">
              {title && (
                <h2 className="text-sm font-semibold tracking-tight text-foreground sm:text-[15px]">
                  {title}
                </h2>
              )}
              {description && (
                <p className="max-w-2xl text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                  {description}
                </p>
              )}
            </div>
            {action && <div className="shrink-0">{action}</div>}
          </div>
        )}
        <div className={cn('space-y-1.5 px-1.5 pb-1.5', !hasHeader && 'pt-1.5')}>
          {children}
        </div>
      </section>
    </GroupedSectionContext.Provider>
  );
}

function GroupedList({ className, ...props }: React.ComponentProps<'div'>) {
  const insideSection = React.useContext(GroupedSectionContext);

  return (
    <div
      data-slot="grouped-list"
      className={cn(
        insideSection
          ? 'relative z-0 isolate flex flex-col overflow-hidden rounded-xl bg-card ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] [&>*]:border-b [&>*]:border-border/55 [&>*:first-child]:rounded-t-xl [&>*:last-child]:rounded-b-xl [&>*:last-child]:border-b-0'
          : 'relative z-0 isolate flex flex-col overflow-hidden rounded-2xl bg-surface-tray p-1.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)] [&>*]:border-b [&>*]:border-border/55 [&>*:first-child]:rounded-t-xl [&>*:last-child]:rounded-b-xl [&>*:last-child]:border-b-0',
        className,
      )}
      {...props}
    />
  );
}

interface GroupedListItemProps extends React.ComponentProps<'div'> {
  interactive?: boolean;
}

function GroupedListItem({
  className,
  interactive = false,
  ...props
}: GroupedListItemProps) {
  return (
    <div
      data-slot="grouped-list-item"
      className={cn(
        'bg-card px-4 py-3.5 shadow-[inset_0_1px_0_0_oklch(1_0_0/4%)] transition-colors sm:px-5 sm:py-4',
        interactive && 'hover:bg-surface-row-hover',
        className,
      )}
      {...props}
    />
  );
}

export { GroupedList, GroupedListItem, GroupedSection };
