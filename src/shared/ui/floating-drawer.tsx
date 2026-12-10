'use client';

import { XIcon } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useEffect, type ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';
import { Button } from './button';

export type FloatingDrawerDirection = 'top' | 'bottom' | 'left' | 'right';
export type FloatingDrawerAnchor =
  | 'top-center'
  | 'top-right'
  | 'top-left'
  | 'bottom-right'
  | 'bottom-left'
  | 'bottom-center';

export interface FloatingDrawerProps {
  open: boolean;
  onClose?: () => void;
  direction?: FloatingDrawerDirection;
  anchor?: FloatingDrawerAnchor;
  contained?: boolean;
  showHandle?: boolean;
  showCloseButton?: boolean;
  title?: string;
  description?: string;
  headerExtra?: ReactNode;
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  'aria-label'?: string;
}

const ANCHOR_CLASSES: Record<FloatingDrawerAnchor, string> = {
  'top-center': 'top-3 inset-x-0 mx-auto w-fit',
  'top-right': 'top-3 right-3',
  'top-left': 'top-3 left-3',
  'bottom-right': 'right-3 bottom-3',
  'bottom-left': 'bottom-3 left-3',
  'bottom-center': 'bottom-3 inset-x-0 mx-auto w-fit',
};

const DIRECTION_OFFSETS: Record<FloatingDrawerDirection, { x: string | number; y: string | number }> = {
  top: { x: 0, y: '-115%' },
  bottom: { x: 0, y: '115%' },
  left: { x: '-115%', y: 0 },
  right: { x: '115%', y: 0 },
};

/**
 * Non-blocking directional floating drawer anchored to a viewport or relative canvas edge.
 * Renders a Clerk nested tray-and-card shell with reduced-motion fallback and Escape dismissal.
 */
export function FloatingDrawer({
  open,
  onClose,
  direction = 'top',
  anchor = 'top-center',
  contained = false,
  showHandle = true,
  showCloseButton = Boolean(onClose),
  title,
  description,
  headerExtra,
  children,
  className,
  contentClassName,
  'aria-label': ariaLabel,
}: FloatingDrawerProps) {
  const prefersReducedMotion = useReducedMotion();
  const offset = DIRECTION_OFFSETS[direction];

  useEffect(() => {
    if (!open || !onClose) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const initialMotion = prefersReducedMotion
    ? { opacity: 0 }
    : { opacity: 0, x: offset.x, y: offset.y };
  const activeMotion = prefersReducedMotion
    ? { opacity: 1 }
    : { opacity: 1, x: 0, y: 0 };

  const hasHeader = Boolean(title || description || headerExtra || (showCloseButton && onClose));

  return (
    <AnimatePresence>
      {open ? (
        <motion.div
          role="region"
          aria-label={title ?? ariaLabel ?? 'Panel mengambang'}
          data-slot="floating-drawer"
          data-direction={direction}
          data-anchor={anchor}
          initial={initialMotion}
          animate={activeMotion}
          exit={initialMotion}
          transition={{
            duration: prefersReducedMotion ? 0.01 : 0.28,
            ease: [0.32, 0.72, 0, 1],
          }}
          className={cn(
            contained ? 'absolute z-30' : 'fixed z-50',
            'max-w-[calc(100%-1.5rem)] rounded-2xl bg-surface-tray p-1.5 text-card-foreground ring-1 ring-border/80 shadow-[var(--shadow-clerk-dialog)] dark:ring-white/[0.08]',
            ANCHOR_CLASSES[anchor],
            className,
          )}
        >
          {showHandle ? (
            <div
              data-slot="floating-drawer-handle"
              aria-hidden="true"
              className="mx-auto mt-0.5 mb-1.5 h-1 w-9 shrink-0 rounded-full bg-foreground/20 dark:bg-white/25"
            />
          ) : null}

          <div
            data-slot="floating-drawer-card"
            className={cn(
              'rounded-xl bg-card p-3 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] dark:ring-white/[0.08]',
              contentClassName,
            )}
          >
            {hasHeader ? (
              <div className="mb-2.5 flex items-start justify-between gap-2">
                <div className="min-w-0">
                  {title ? (
                    <h3 className="text-xs font-semibold tracking-tight text-foreground">
                      {title}
                    </h3>
                  ) : null}
                  {description ? (
                    <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                      {description}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {headerExtra}
                  {showCloseButton && onClose ? (
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={onClose}
                      aria-label="Tutup panel"
                    >
                      <XIcon />
                    </Button>
                  ) : null}
                </div>
              </div>
            ) : null}

            {children}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
