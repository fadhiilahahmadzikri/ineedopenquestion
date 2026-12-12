'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { XIcon } from 'lucide-react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useHotkey } from '@/shared/hotkeys';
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
export type FloatingDrawerEdgeStyle = 'floating' | 'flush';

export interface FloatingDrawerProps {
  open: boolean;
  onClose?: () => void;
  direction?: FloatingDrawerDirection;
  anchor?: FloatingDrawerAnchor;
  edgeStyle?: FloatingDrawerEdgeStyle;
  contained?: boolean;
  dismissOnOutsideClick?: boolean;
  ignoreOutsideSelector?: string;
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

const FLUSH_ANCHOR_CLASSES: Record<FloatingDrawerAnchor, string> = {
  'top-center': 'top-0 inset-x-0 mx-auto w-fit rounded-t-none border-t-0 pt-1',
  'top-right': 'top-0 right-3 rounded-t-none border-t-0 pt-1',
  'top-left': 'top-0 left-3 rounded-t-none border-t-0 pt-1',
  'bottom-right': 'right-3 bottom-0 rounded-b-none border-b-0 pb-1',
  'bottom-left': 'bottom-0 left-3 rounded-b-none border-b-0 pb-1',
  'bottom-center': 'bottom-0 inset-x-0 mx-auto w-fit rounded-b-none border-b-0 pb-1',
};

const DIRECTION_OFFSETS: Record<FloatingDrawerDirection, { x: string | number; y: string | number }> = {
  top: { x: 0, y: '-115%' },
  bottom: { x: 0, y: '115%' },
  left: { x: '-115%', y: 0 },
  right: { x: '115%', y: 0 },
};

const REDUCED_DIRECTION_OFFSETS: Record<FloatingDrawerDirection, { x: number; y: number }> = {
  top: { x: 0, y: -14 },
  bottom: { x: 0, y: 14 },
  left: { x: -14, y: 0 },
  right: { x: 14, y: 0 },
};

/**
 * Non-blocking directional floating drawer anchored to a viewport or relative canvas edge.
 * Renders a Clerk nested tray-and-card shell with edge-flush Topper parity, compositor sliding,
 * and Escape dismissal.
 */
export function FloatingDrawer({
  open,
  onClose,
  direction = 'top',
  anchor = 'top-center',
  edgeStyle = 'floating',
  contained = false,
  dismissOnOutsideClick = false,
  ignoreOutsideSelector,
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
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const offset = prefersReducedMotion
    ? REDUCED_DIRECTION_OFFSETS[direction]
    : DIRECTION_OFFSETS[direction];
  const isFlush = edgeStyle === 'flush';

  useEffect(() => {
    if (!open || !dismissOnOutsideClick || !onClose) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (!target) return;
      if (drawerRef.current?.contains(target)) return;
      if (ignoreOutsideSelector && target.closest(ignoreOutsideSelector)) return;
      onClose();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [dismissOnOutsideClick, ignoreOutsideSelector, onClose, open]);

  useHotkey(
    'Escape',
    () => {
      onClose?.();
    },
    {
      enabled: Boolean(open && onClose),
      capture: contained,
      stopPropagation: contained,
      preventDefault: contained,
      conflictBehavior: 'allow',
      ignoreDefaultPrevented: true,
    },
  );

  const initialMotion = prefersReducedMotion
    ? { opacity: 0, x: offset.x, y: offset.y }
    : isFlush
      ? { opacity: 1, x: offset.x, y: offset.y }
      : { opacity: 0.88, x: offset.x, y: offset.y };
  const activeMotion = { opacity: 1, x: 0, y: 0 };
  const exitMotion = prefersReducedMotion
    ? { opacity: 0, x: offset.x, y: offset.y }
    : isFlush
      ? { opacity: 1, x: offset.x, y: offset.y }
      : { opacity: 0, x: offset.x, y: offset.y };

  const hasHeader = Boolean(title || description || headerExtra || (showCloseButton && onClose));
  const handleAtBottom = isFlush && direction === 'top';

  return (
    <AnimatePresence initial={false}>
      {open ? (
        <motion.div
          ref={drawerRef}
          role="region"
          aria-label={title ?? ariaLabel ?? 'Panel mengambang'}
          data-slot="floating-drawer"
          data-direction={direction}
          data-anchor={anchor}
          data-edge={edgeStyle}
          initial={initialMotion}
          animate={activeMotion}
          exit={exitMotion}
          transition={
            prefersReducedMotion
              ? { duration: 0.14, ease: 'easeOut' }
              : {
                  duration: 0.34,
                  ease: [0.32, 0.72, 0, 1],
                  opacity: { duration: 0.16, ease: 'easeOut' },
                }
          }
          className={cn(
            contained ? 'absolute z-30' : 'fixed z-50',
            'flex max-w-[calc(100%-1.5rem)] flex-col rounded-2xl bg-surface-tray p-1.5 text-card-foreground ring-1 ring-border/80 shadow-[var(--shadow-clerk-dialog)] will-change-transform dark:ring-white/[0.08]',
            isFlush ? FLUSH_ANCHOR_CLASSES[anchor] : ANCHOR_CLASSES[anchor],
            className,
          )}
        >
          {showHandle ? (
            <div
              data-slot="floating-drawer-handle"
              aria-hidden="true"
              className={cn(
                'mx-auto h-1 w-9 shrink-0 rounded-full bg-foreground/20 dark:bg-white/25',
                handleAtBottom ? 'order-last mt-1.5 mb-0.5' : 'mt-0.5 mb-1.5',
              )}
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
