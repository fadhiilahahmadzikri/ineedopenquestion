import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from 'cn';
import {
  ForgedEmblem,
  type ForgedEmblemMode,
  type ForgedEmblemObject,
  type ForgedEmblemReducedMotionPolicy,
  type ForgedEmblemSize,
} from '@/shared/ui/forged-emblem';

interface EmptyProps extends React.ComponentProps<'div'> {
  /** Renders a subtle neutral studio spotlight backdrop behind the emblem. */
  ambient?: boolean;
}

function Empty({ className, ambient = true, children, ...props }: EmptyProps) {
  return (
    <div
      data-slot="empty"
      className={cn(
        'relative flex w-full min-w-0 flex-1 flex-col items-center justify-center gap-5 overflow-hidden rounded-xl border-dashed px-6 py-10 text-center text-balance sm:py-12',
        className,
      )}
      {...props}
    >
      {ambient ? (
        <div
          aria-hidden="true"
          data-slot="empty-ambient"
          className="pointer-events-none absolute inset-0 overflow-hidden select-none"
        >
          <div
            className={cn(
              'absolute -inset-16 rounded-full blur-3xl',
              'bg-[radial-gradient(ellipse_88%_82%_at_50%_24%,oklch(0.22_0.014_260/0.06)_0%,oklch(0.22_0.014_260/0.036)_20%,oklch(0.22_0.014_260/0.02)_40%,oklch(0.22_0.014_260/0.009)_60%,oklch(0.22_0.014_260/0.003)_78%,transparent_94%)]',
              'dark:bg-[radial-gradient(ellipse_88%_82%_at_50%_24%,oklch(1_0_0/0.07)_0%,oklch(1_0_0/0.044)_20%,oklch(1_0_0/0.024)_40%,oklch(1_0_0/0.011)_60%,oklch(1_0_0/0.003)_78%,transparent_94%)]',
            )}
          />
          <div
            className={cn(
              'absolute inset-x-[18%] top-0 h-[58%] rounded-full blur-2xl',
              'bg-[radial-gradient(ellipse_70%_62%_at_50%_38%,oklch(0.22_0.014_260/0.035)_0%,oklch(0.22_0.014_260/0.012)_48%,transparent_88%)]',
              'dark:bg-[radial-gradient(ellipse_70%_62%_at_50%_38%,oklch(1_0_0/0.045)_0%,oklch(1_0_0/0.016)_48%,transparent_88%)]',
            )}
          />
        </div>
      ) : null}
      {children}
    </div>
  );
}

function EmptyHeader({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="empty-header"
      className={cn('relative z-10 flex max-w-md flex-col items-center gap-2', className)}
      {...props}
    />
  );
}

const emptyMediaVariants = cva(
  'mb-1.5 flex shrink-0 items-center justify-center [&_svg]:pointer-events-none [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        default: 'bg-transparent',
        icon: "flex size-8 shrink-0 items-center justify-center rounded-lg bg-muted text-foreground [&_svg:not([class*='size-'])]:size-4",
        emblem: 'mb-2 bg-transparent',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

interface EmptyMediaProps
  extends React.ComponentProps<'div'>,
    VariantProps<typeof emptyMediaVariants> {
  emblemObject?: ForgedEmblemObject;
  emblemSize?: ForgedEmblemSize;
  emblemMode?: ForgedEmblemMode;
  reducedMotionPolicy?: ForgedEmblemReducedMotionPolicy;
  interactive?: boolean;
  emblemLabel?: string;
}

function EmptyMedia({
  className,
  variant = 'default',
  emblemObject = 'orb',
  emblemSize = 'lg',
  emblemMode = 'loop',
  reducedMotionPolicy = 'ignore',
  interactive = false,
  emblemLabel,
  children,
  ...props
}: EmptyMediaProps) {
  return (
    <div
      data-slot="empty-icon"
      data-variant={variant}
      className={cn(emptyMediaVariants({ variant, className }))}
      {...props}
    >
      {variant === 'emblem' && children === undefined ? (
        <ForgedEmblem
          object={emblemObject}
          size={emblemSize}
          mode={emblemMode}
          reducedMotionPolicy={reducedMotionPolicy}
          interactive={interactive}
          label={emblemLabel}
        />
      ) : (
        children
      )}
    </div>
  );
}

function EmptyTitle({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="empty-title"
      className={cn('font-heading text-base font-semibold tracking-tight text-foreground', className)}
      {...props}
    />
  );
}

function EmptyDescription({ className, ...props }: React.ComponentProps<'p'>) {
  return (
    <div
      data-slot="empty-description"
      className={cn(
        'text-sm leading-relaxed text-muted-foreground [&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary',
        className,
      )}
      {...props}
    />
  );
}

function EmptyContent({ className, ...props }: React.ComponentProps<'div'>) {
  return (
    <div
      data-slot="empty-content"
      className={cn(
        'relative z-10 flex w-full max-w-sm min-w-0 flex-col items-center gap-2.5 text-sm text-balance',
        className,
      )}
      {...props}
    />
  );
}

export {
  Empty,
  EmptyHeader,
  EmptyTitle,
  EmptyDescription,
  EmptyContent,
  EmptyMedia,
};
