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
        'relative flex min-h-0 flex-1 overflow-hidden bg-surface-tray/90 p-1.5 gap-1.5',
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
 * On narrow screens (< md), switches to a contained overlay panel inside the workspace shell.
 */
export function BentoWorkspaceSidebar({
  open,
  side,
  widthClassName = 'md:w-56',
  children,
  className,
  ...props
}: BentoWorkspaceSidebarProps) {
  return (
    <aside
      data-slot={`bento-workspace-sidebar-${side}`}
      data-state={open ? 'open' : 'closed'}
      aria-hidden={!open || undefined}
      className={cn(
        'flex min-h-0 flex-col overflow-hidden rounded-xl bg-card ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] transition-[width,opacity,transform] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none',
        'max-md:absolute max-md:inset-y-1.5 max-md:z-30 max-md:max-w-[calc(100%-0.75rem)]',
        side === 'left' ? 'max-md:left-1.5' : 'max-md:right-1.5',
        open
          ? cn(
              'w-64 opacity-100',
              widthClassName,
              'max-md:translate-x-0',
            )
          : cn(
              'pointer-events-none w-0 opacity-0 ring-0 shadow-none md:w-0',
              side === 'left' ? 'max-md:-translate-x-full' : 'max-md:translate-x-full',
            ),
        className,
      )}
      {...props}
    >
      <div className={cn('flex min-h-0 flex-1 flex-col', !open && 'invisible')}>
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
