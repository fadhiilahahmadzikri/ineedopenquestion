import * as React from 'react';
import { cn } from '@/shared/lib/utils';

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
  return (
    <section className={cn('space-y-3', className)}>
      {(title || description || action) && (
        <div className="flex flex-wrap items-end justify-between gap-3 px-0.5">
          <div className="space-y-0.5">
            {title && (
              <h2 className="text-base font-medium tracking-tight text-foreground">{title}</h2>
            )}
            {description && (
              <p className="max-w-xl text-sm text-muted-foreground">{description}</p>
            )}
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </div>
      )}
      {children}
    </section>
  );
}

function GroupedList({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="grouped-list"
      className={cn(
        'relative z-0 isolate flex flex-col overflow-hidden rounded-2xl bg-surface-tray p-1 ring-1 ring-border/75 shadow-[var(--shadow-clerk-tray)] [&>*]:border-b [&>*]:border-border/55 [&>*:first-child]:rounded-t-xl [&>*:last-child]:rounded-b-xl [&>*:last-child]:border-b-0',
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
