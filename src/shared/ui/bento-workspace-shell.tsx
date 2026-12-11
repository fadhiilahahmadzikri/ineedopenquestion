'use client';

import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

interface BentoWorkspaceShellProps extends ComponentProps<'div'> {
  children: ReactNode;
}

/**
 * Master Clerk tray-and-card shell hosting internal collapsible left/right sidebars
 * alongside a fluid center workspace that morphs smoothly when side panels open.
 */
export function BentoWorkspaceShell({
  children,
  className,
  ...props
}: BentoWorkspaceShellProps) {
  return (
    <div
      data-slot="bento-workspace-shell"
      className={cn(
        'relative flex min-h-0 flex-1 gap-1.5 overflow-hidden bg-surface-tray/90 p-1.5',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

interface BentoWorkspaceSidebarProps extends ComponentProps<'aside'> {
  open: boolean;
  side: 'left' | 'right';
  widthClassName?: string;
  children: ReactNode;
}

/**
 * Internal collapsible Bento sidebar nested inside BentoWorkspaceShell (never at app root).
 * Uses a fixed inner width container paired with hardware translate-x sliding across desktop
 * and mobile so drawer text never squashes or pops abruptly during open/close transitions.
 */
export function BentoWorkspaceSidebar({
  open,
  side,
  widthClassName = 'md:w-56',
  children,
  className,
  ...props
}: BentoWorkspaceSidebarProps) {
  const closedShiftClass = side === 'left' ? '-translate-x-full' : 'translate-x-full';
  const closedGapCompensation = side === 'left' ? 'md:-ml-1.5' : 'md:-mr-1.5';

  return (
    <aside
      data-slot={`bento-workspace-sidebar-${side}`}
      data-state={open ? 'open' : 'closed'}
      aria-hidden={!open || undefined}
      inert={!open || undefined}
      className={cn(
        'flex min-h-0 shrink-0 flex-col overflow-hidden rounded-xl bg-card ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] transition-[width,margin,opacity,transform] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] will-change-transform motion-reduce:transition-none',
        'max-md:absolute max-md:inset-y-1.5 max-md:z-30 max-md:max-w-[calc(100%-0.75rem)]',
        side === 'left' ? 'max-md:left-1.5' : 'max-md:right-1.5',
        open
          ? cn('w-64 translate-x-0 opacity-100', widthClassName)
          : cn(
              'pointer-events-none w-0 opacity-0 ring-0 shadow-none md:w-0',
              closedGapCompensation,
              closedShiftClass,
            ),
        className,
      )}
      {...props}
    >
      <div
        className={cn(
          'flex min-h-0 w-64 shrink-0 flex-1 flex-col',
          widthClassName === 'md:w-80' ? 'md:w-80' : 'md:w-56',
          side === 'left' ? 'ml-auto' : 'mr-auto',
        )}
      >
        {children}
      </div>
    </aside>
  );
}

interface BentoWorkspaceCanvasProps extends ComponentProps<'div'> {
  children: ReactNode;
}

/**
 * Primary center Bento card surface that adapts its width smoothly as adjacent
 * internal sidebars expand or collapse inside BentoWorkspaceShell.
 */
export function BentoWorkspaceCanvas({
  children,
  className,
  ...props
}: BentoWorkspaceCanvasProps) {
  return (
    <div
      data-slot="bento-workspace-canvas"
      className={cn(
        'relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-xl bg-[#070a12] ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] transition-[width,flex-basis] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}
