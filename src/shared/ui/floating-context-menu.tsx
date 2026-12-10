'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/shared/lib/utils';

interface FloatingContextMenuProps {
  open: boolean;
  x: number;
  y: number;
  title?: string;
  subtitle?: string;
  ariaLabel: string;
  onDismiss: () => void;
  children: ReactNode;
  className?: string;
}

/**
 * Pointer-anchored Clerk-styled context menu contained within a canvas wrapper.
 * Supports Escape key and outside-click dismissal across mouse and keyboard flows.
 */
export function FloatingContextMenu({
  open,
  x,
  y,
  title,
  subtitle,
  ariaLabel,
  onDismiss,
  children,
  className,
}: FloatingContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onDismiss();
      }
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && menuRef.current && !menuRef.current.contains(target)) {
        onDismiss();
      }
    };

    window.addEventListener('keydown', handleKeyDown, { capture: true });
    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [onDismiss, open]);

  if (!open) return null;

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={ariaLabel}
      style={{ left: x, top: y }}
      className={cn(
        'absolute z-40 w-60 rounded-2xl bg-surface-tray/96 p-1 text-popover-foreground ring-1 ring-border/85 shadow-[var(--shadow-clerk-dialog)] backdrop-blur-sm',
        className,
      )}
    >
      <div className="rounded-xl bg-card p-1 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
        {title || subtitle ? (
          <div className="border-b border-border/55 px-2.5 py-1.5">
            {title ? (
              <p className="truncate text-[11px] font-semibold text-foreground">{title}</p>
            ) : null}
            {subtitle ? (
              <p className="truncate text-[10px] text-muted-foreground">{subtitle}</p>
            ) : null}
          </div>
        ) : null}
        <div className="space-y-0.5 pt-1">{children}</div>
      </div>
    </div>
  );
}

interface FloatingContextMenuItemProps {
  icon?: ReactNode;
  label: string;
  description?: string;
  tone?: 'default' | 'destructive';
  disabled?: boolean;
  autoFocus?: boolean;
  onSelect: () => void;
}

/**
 * Accessible action item rendered inside FloatingContextMenu.
 */
export function FloatingContextMenuItem({
  icon,
  label,
  description,
  tone = 'default',
  disabled = false,
  autoFocus = false,
  onSelect,
}: FloatingContextMenuItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      disabled={disabled}
      autoFocus={autoFocus}
      onClick={onSelect}
      className={cn(
        'flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45',
        tone === 'destructive'
          ? 'font-medium text-destructive hover:bg-destructive/12 focus-visible:bg-destructive/12'
          : 'font-medium text-foreground hover:bg-accent focus-visible:bg-accent',
      )}
    >
      {icon ? <span className="shrink-0">{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{label}</span>
        {description ? (
          <span className="block truncate text-[10px] font-normal text-muted-foreground">
            {description}
          </span>
        ) : null}
      </span>
    </button>
  );
}
