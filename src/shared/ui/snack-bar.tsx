'use client';

import type { ReactNode } from 'react';
import { mergeProps } from '@base-ui/react/merge-props';
import { useRender } from '@base-ui/react/use-render';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/shared/lib/utils';
import { Spinner } from './spinner';

const VISIBILITY_CLASSES = {
  mobile: 'md:hidden',
  compact: 'lg:hidden',
  always: '',
} as const;

const OFFSET_CLASSES = {
  base: 'bottom-[max(0.75rem,env(safe-area-inset-bottom))]',
  'above-bar': 'bottom-[calc(4.75rem+env(safe-area-inset-bottom))]',
} as const;

export interface SnackBarProps {
  children: ReactNode;
  visibility?: keyof typeof VISIBILITY_CLASSES;
  offsetBottom?: keyof typeof OFFSET_CLASSES;
  className?: string;
  contentClassName?: string;
  'aria-label'?: string;
}

/**
 * Agnostic floating bottom toolbar shell styled with Clerk tray-and-card surfaces.
 * Keeps mobile/compact screen headers free of button crowding with >=44px touch targets.
 */
export function SnackBar({
  children,
  visibility = 'mobile',
  offsetBottom = 'base',
  className,
  contentClassName,
  'aria-label': ariaLabel = 'Bilah tindakan cepat',
}: SnackBarProps) {
  return (
    <div
      data-slot="snack-bar"
      className={cn(
        'fixed inset-x-3 z-40 mx-auto max-w-md rounded-2xl border border-white/10 bg-surface-tray/95 p-1.5 shadow-[var(--shadow-clerk-dialog)] backdrop-blur-md',
        OFFSET_CLASSES[offsetBottom],
        VISIBILITY_CLASSES[visibility],
        className,
      )}
    >
      <div
        role="toolbar"
        aria-label={ariaLabel}
        data-slot="snack-bar-toolbar"
        className={cn(
          'flex items-center gap-1.5 rounded-xl bg-card p-1 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] dark:ring-white/[0.08]',
          contentClassName,
        )}
      >
        {children}
      </div>
    </div>
  );
}

const snackBarActionVariants = cva(
  "relative inline-flex h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-[0.375rem] text-sm font-medium whitespace-nowrap transition-[transform,box-shadow,background-image,color,opacity] outline-none select-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 active:scale-[0.98] motion-reduce:active:scale-100 disabled:pointer-events-none disabled:opacity-40 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        primary:
          'bg-primary [background-image:var(--btn-primary-bg)] px-4 text-primary-foreground shadow-[var(--shadow-clerk-btn-primary)] hover:[background-image:var(--btn-primary-bg-hover)] active:[box-shadow:var(--shadow-clerk-btn-primary-active)]',
        secondary:
          'min-w-11 bg-input-surface [background-image:var(--btn-outline-bg)] px-3 text-foreground shadow-[var(--shadow-clerk-btn-secondary)] hover:[background-image:var(--btn-outline-bg-hover)] active:[box-shadow:var(--shadow-clerk-btn-secondary-active)]',
        nav: 'min-w-11 bg-secondary [background-image:var(--btn-secondary-bg)] px-2.5 text-secondary-foreground shadow-[var(--shadow-clerk-btn-secondary)] hover:[background-image:var(--btn-secondary-bg-hover)] active:[box-shadow:var(--shadow-clerk-btn-secondary-active)]',
        destructive:
          'min-w-11 [background-image:var(--btn-destructive-bg)] px-3 text-destructive shadow-[var(--shadow-clerk-btn-secondary)] hover:[background-image:var(--btn-destructive-bg-hover)] active:[box-shadow:var(--shadow-clerk-btn-secondary-active)]',
      },
      fill: {
        true: 'min-w-0 flex-1',
        false: '',
      },
    },
    defaultVariants: {
      variant: 'secondary',
      fill: false,
    },
  },
);

export type SnackBarActionProps = useRender.ComponentProps<'button'> &
  VariantProps<typeof snackBarActionVariants> & {
    loading?: boolean;
  };

/**
 * Composable button segment inside SnackBar supporting custom triggers via Base UI `render`.
 */
export function SnackBarAction({
  variant = 'secondary',
  fill = false,
  loading = false,
  disabled,
  className,
  children,
  render,
  type = 'button',
  ...props
}: SnackBarActionProps) {
  const isDisabled = Boolean(disabled || loading);

  return useRender({
    defaultTagName: 'button',
    props: mergeProps<'button'>(
      {
        ...(render ? {} : { type }),
        disabled: isDisabled,
        'aria-busy': loading || undefined,
        className: cn(snackBarActionVariants({ variant, fill }), className),
        children: (
          <>
            {loading ? <Spinner className="size-4" aria-hidden="true" /> : null}
            {children}
          </>
        ),
      },
      props,
    ),
    render,
    state: {
      slot: 'snack-bar-action',
      variant: variant ?? 'secondary',
    },
  });
}

export function SnackBarDivider({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      data-slot="snack-bar-divider"
      className={cn('h-6 w-px shrink-0 bg-border/65', className)}
    />
  );
}
