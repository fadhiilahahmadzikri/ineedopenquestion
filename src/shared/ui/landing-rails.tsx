import type { ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

export function DotBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full text-foreground/[0.045]"
      style={{
        backgroundImage: 'radial-gradient(circle at 6px 6px, currentColor 0.75px, transparent 0.75px)',
        backgroundSize: '12px 12px',
      }}
    />
  );
}

export function DashedHorizontalRule({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      preserveAspectRatio="none"
      className={cn(
        'pointer-events-none relative left-1/2 block h-[1px] w-[200dvw] -translate-x-1/2',
        className,
      )}
    >
      <line
        x1="0"
        y1="0.5"
        x2="100%"
        y2="0.5"
        stroke="var(--border)"
        strokeWidth="1"
        strokeDasharray="16,16"
      />
    </svg>
  );
}

export function CornerAnchorSquares() {
  const nodeClass =
    'absolute size-[14px] rounded-[3px] border border-border bg-background';
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 select-none">
      <div className={cn(nodeClass, '-top-[7px] -left-[7px]')} />
      <div className={cn(nodeClass, '-top-[7px] -right-[7px]')} />
      <div className={cn(nodeClass, '-bottom-[7px] -left-[7px]')} />
      <div className={cn(nodeClass, '-bottom-[7px] -right-[7px]')} />
    </div>
  );
}

export function RailSection({
  id,
  children,
  className,
}: {
  id?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      id={id}
      className={cn(
        'relative z-10 mx-auto w-full max-w-[1200px] border-x border-dashed border-border',
        className,
      )}
    >
      {children}
    </section>
  );
}
