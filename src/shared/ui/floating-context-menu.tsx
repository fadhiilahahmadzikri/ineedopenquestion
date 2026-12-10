'use client';

import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { useHotkey } from '@/shared/hotkeys';
import { cn } from '@/shared/lib/utils';
import { HotkeysScopeGate } from '@/shared/ui/app-hotkeys-provider';
import { Spinner } from '@/shared/ui/spinner';

interface FloatingContextMenuAsyncControl {
  beginPending: () => void;
  endPending: () => void;
  dismissMenu: () => void;
}

const FloatingContextMenuAsyncContext =
  createContext<FloatingContextMenuAsyncControl | null>(null);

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

function FloatingContextMenuEscapeHotkey({
  menuRef,
  enabled,
  onDismiss,
}: {
  menuRef: RefObject<HTMLDivElement | null>;
  enabled: boolean;
  onDismiss: () => void;
}) {
  useHotkey('Escape', () => onDismiss(), {
    target: menuRef,
    enabled,
    preventDefault: true,
    stopPropagation: true,
  });
  return null;
}

/**
 * Pointer-anchored Clerk-styled context menu contained within a canvas wrapper.
 * Supports Escape key via exclusive HotkeysProvider scope, outside-click dismissal,
 * and agnostic async item loading states.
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
  const [pendingCount, setPendingCount] = useState(0);

  const asyncContextValue = useMemo<FloatingContextMenuAsyncControl>(
    () => ({
      beginPending: () => setPendingCount((count) => count + 1),
      endPending: () => setPendingCount((count) => Math.max(0, count - 1)),
      dismissMenu: onDismiss,
    }),
    [onDismiss],
  );

  useEffect(() => {
    if (!open) return;

    if (menuRef.current && !menuRef.current.contains(document.activeElement)) {
      menuRef.current.focus({ preventScroll: true });
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (pendingCount > 0) return;
      const target = event.target;
      if (target instanceof Node && menuRef.current && !menuRef.current.contains(target)) {
        onDismiss();
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [onDismiss, open, pendingCount]);

  if (!open) return null;

  return (
    <HotkeysScopeGate exclusive enabled={open}>
      <FloatingContextMenuEscapeHotkey
        menuRef={menuRef}
        enabled={pendingCount === 0}
        onDismiss={onDismiss}
      />
      <FloatingContextMenuAsyncContext.Provider value={asyncContextValue}>
        <div
          ref={menuRef}
          role="menu"
          tabIndex={-1}
          aria-label={ariaLabel}
          style={{ left: x, top: y }}
          className={cn(
            'absolute z-40 w-60 rounded-2xl bg-surface-tray/96 p-1 text-popover-foreground outline-none ring-1 ring-border/85 shadow-[var(--shadow-clerk-dialog)] backdrop-blur-sm',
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
      </FloatingContextMenuAsyncContext.Provider>
    </HotkeysScopeGate>
  );
}

interface FloatingContextMenuItemProps {
  icon?: ReactNode;
  trailing?: ReactNode;
  label: string;
  description?: string;
  tone?: 'default' | 'destructive';
  disabled?: boolean;
  pending?: boolean;
  pendingLabel?: string;
  autoFocus?: boolean;
  onSelect?: () => void;
  onAsyncSelect?: () => Promise<unknown> | unknown;
}

/**
 * Accessible action item rendered inside FloatingContextMenu with agnostic async pending support.
 */
export function FloatingContextMenuItem({
  icon,
  trailing,
  label,
  description,
  tone = 'default',
  disabled = false,
  pending,
  pendingLabel = 'Memproses...',
  autoFocus = false,
  onSelect,
  onAsyncSelect,
}: FloatingContextMenuItemProps) {
  const menuCtx = useContext(FloatingContextMenuAsyncContext);
  const mountedRef = useRef(true);
  const [internalPending, setInternalPending] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const isPending = Boolean(pending || internalPending);

  const handleClick = async () => {
    if (isPending || disabled) return;
    if (onAsyncSelect) {
      const result = onAsyncSelect();
      if (
        result !== null &&
        result !== undefined &&
        typeof (result as PromiseLike<unknown>).then === 'function'
      ) {
        setInternalPending(true);
        menuCtx?.beginPending();
        try {
          await result;
        } finally {
          if (mountedRef.current) {
            setInternalPending(false);
          }
          menuCtx?.endPending();
          menuCtx?.dismissMenu();
        }
        return;
      }
      menuCtx?.dismissMenu();
      return;
    }
    onSelect?.();
  };

  return (
    <button
      type="button"
      role="menuitem"
      disabled={Boolean(disabled || isPending)}
      aria-busy={isPending || undefined}
      autoFocus={autoFocus}
      onClick={() => void handleClick()}
      className={cn(
        'flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-45',
        isPending && 'opacity-85',
        tone === 'destructive'
          ? 'font-medium text-destructive hover:bg-destructive/12 focus-visible:bg-destructive/12'
          : 'font-medium text-foreground hover:bg-accent focus-visible:bg-accent',
      )}
    >
      {icon ? <span className="shrink-0">{icon}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate">{isPending ? pendingLabel : label}</span>
        {description && !isPending ? (
          <span className="block truncate text-[10px] font-normal text-muted-foreground">
            {description}
          </span>
        ) : null}
      </span>
      {isPending ? (
        <Spinner
          data-slot="floating-context-menu-item-spinner"
          className="ml-auto size-3.5 shrink-0 text-muted-foreground"
          aria-hidden="true"
        />
      ) : trailing ? (
        <span className="ml-auto shrink-0">{trailing}</span>
      ) : null}
    </button>
  );
}
