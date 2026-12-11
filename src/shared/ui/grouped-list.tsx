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
          '[--section-tray-inset:0.25rem] [--section-card-px:1rem] sm:[--section-card-px:1.25rem] [--section-rail-px:calc(var(--section-tray-inset)+var(--section-card-px))]',
          className,
        )}
      >
        {hasHeader && (
          <div className="flex flex-wrap items-end justify-between gap-3 px-(--section-rail-px) pt-3.5 pb-3 sm:pt-4 sm:pb-3.5">
            <div className="min-w-0 space-y-0.5">
              {title && (
                <h2 className="text-[15px] leading-snug font-semibold tracking-[-0.015em] text-foreground">
                  {title}
                </h2>
              )}
              {description && (
                <p className="max-w-2xl text-xs leading-5 font-normal text-muted-foreground sm:text-[13px]">
                  {description}
                </p>
              )}
            </div>
            {action && <div className="shrink-0">{action}</div>}
          </div>
        )}
        <div
          className={cn(
            'space-y-1.5 px-(--section-tray-inset) pb-(--section-tray-inset)',
            !hasHeader && 'pt-(--section-tray-inset)',
          )}
        >
          {children}
        </div>
      </section>
    </GroupedSectionContext.Provider>
  );
}

/**
 * Flush horizontal slot inside GroupedSection (toolbars, notices, footers) aligned
 * on the exact same vertical rail as the section header and GroupedListItem content.
 */
function GroupedSectionSlot({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="grouped-section-slot"
      className={cn('px-(--section-card-px)', className)}
      {...props}
    />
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
          : 'relative z-0 isolate flex flex-col overflow-hidden rounded-2xl bg-surface-tray [--section-tray-inset:0.25rem] [--section-card-px:1rem] sm:[--section-card-px:1.25rem] p-(--section-tray-inset) ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)] [&>*]:border-b [&>*]:border-border/55 [&>*:first-child]:rounded-t-xl [&>*:last-child]:rounded-b-xl [&>*:last-child]:border-b-0',
        className,
      )}
      {...props}
    />
  );
}

const GROUPED_ITEM_PADDING_CLASS = 'px-(--section-card-px,1rem) py-3.5 sm:py-4';

interface GroupedListItemProps extends React.ComponentProps<'div'> {
  interactive?: boolean;
  flush?: boolean;
}

function GroupedListItem({
  className,
  interactive = false,
  flush = false,
  ...props
}: GroupedListItemProps) {
  return (
    <div
      data-slot="grouped-list-item"
      className={cn(
        'bg-card shadow-[inset_0_1px_0_0_oklch(1_0_0/5%)] transition-colors',
        !flush && GROUPED_ITEM_PADDING_CLASS,
        interactive && 'hover:bg-surface-row-hover',
        className,
      )}
      {...props}
    />
  );
}

export {
  GROUPED_ITEM_PADDING_CLASS,
  GroupedList,
  GroupedListItem,
  GroupedSection,
  GroupedSectionSlot,
};
