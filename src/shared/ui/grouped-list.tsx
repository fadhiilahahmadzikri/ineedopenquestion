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
        'flex flex-col gap-[2px] overflow-hidden rounded-2xl border border-border/60 bg-border/40',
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
        'bg-card px-4 py-3.5 transition-colors sm:px-5 sm:py-4',
        interactive && 'hover:bg-accent/50',
        className,
      )}
      {...props}
    />
  );
}

export { GroupedList, GroupedListItem, GroupedSection };
