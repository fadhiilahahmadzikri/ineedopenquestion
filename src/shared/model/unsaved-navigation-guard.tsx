'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from 'react';
import { usePathname, useRouter } from 'next/navigation';

export interface ActiveNavigationGuard {
  isDirty: () => boolean;
  onRequestLeave: (proceed: () => void) => void;
}

interface UnsavedNavigationContextValue {
  registerGuard: (guard: ActiveNavigationGuard) => () => void;
  requestNavigation: (proceed: () => void) => void;
  bypassTemporarily: (fn: () => void) => void;
}

const UnsavedNavigationContext = createContext<UnsavedNavigationContextValue | null>(null);

function resolveInternalAnchorHref(anchor: HTMLAnchorElement): string | null {
  const rawHref = anchor.getAttribute('href');
  if (!rawHref || rawHref.startsWith('#')) return null;
  if (anchor.hasAttribute('download')) return null;
  const target = anchor.getAttribute('target');
  if (target && target.toLowerCase() !== '_self') return null;

  try {
    const resolved = new URL(anchor.href, window.location.href);
    if (resolved.origin !== window.location.origin) return null;
    if (resolved.href === window.location.href) return null;
    return `${resolved.pathname}${resolved.search}${resolved.hash}`;
  } catch {
    return null;
  }
}

/**
 * Coordinates in-app navigation blocking across Link clicks and browser history
 * transitions whenever an active editor registers unsaved changes.
 */
export function UnsavedNavigationProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const guardRef = useRef<ActiveNavigationGuard | null>(null);
  const bypassRef = useRef(false);
  const lastCommittedHrefRef = useRef<string>('');
  const ignoringSentinelPopRef = useRef(false);

  useEffect(() => {
    lastCommittedHrefRef.current = window.location.href;
  }, [pathname]);

  const bypassTemporarily = useCallback((fn: () => void) => {
    bypassRef.current = true;
    try {
      fn();
    } finally {
      window.setTimeout(() => {
        bypassRef.current = false;
      }, 250);
    }
  }, []);

  const requestNavigation = useCallback(
    (proceed: () => void) => {
      const guard = guardRef.current;
      if (bypassRef.current || !guard || !guard.isDirty()) {
        proceed();
        return;
      }
      guard.onRequestLeave(() => {
        bypassTemporarily(proceed);
      });
    },
    [bypassTemporarily],
  );

  const registerGuard = useCallback((guard: ActiveNavigationGuard) => {
    guardRef.current = guard;
    return () => {
      if (guardRef.current === guard) {
        guardRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    function onDocumentClick(event: MouseEvent) {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const target = event.target as Element | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;

      const guard = guardRef.current;
      if (bypassRef.current || !guard || !guard.isDirty()) return;

      const internalHref = resolveInternalAnchorHref(anchor);
      if (!internalHref) return;

      event.preventDefault();
      event.stopPropagation();
      guard.onRequestLeave(() => {
        bypassTemporarily(() => {
          router.push(internalHref);
        });
      });
    }

    function onPopState() {
      if (ignoringSentinelPopRef.current) {
        ignoringSentinelPopRef.current = false;
        return;
      }
      const guard = guardRef.current;
      if (bypassRef.current || !guard || !guard.isDirty()) {
        lastCommittedHrefRef.current = window.location.href;
        return;
      }

      const restoreHref = lastCommittedHrefRef.current || window.location.href;
      if (window.location.href !== restoreHref) {
        ignoringSentinelPopRef.current = true;
        window.history.pushState(null, '', restoreHref);
        window.setTimeout(() => {
          ignoringSentinelPopRef.current = false;
        }, 0);
      }

      guard.onRequestLeave(() => {
        bypassTemporarily(() => {
          window.history.back();
        });
      });
    }

    document.addEventListener('click', onDocumentClick, { capture: true });
    window.addEventListener('popstate', onPopState);
    return () => {
      document.removeEventListener('click', onDocumentClick, { capture: true });
      window.removeEventListener('popstate', onPopState);
    };
  }, [bypassTemporarily, router]);

  const value = useMemo<UnsavedNavigationContextValue>(
    () => ({ registerGuard, requestNavigation, bypassTemporarily }),
    [bypassTemporarily, registerGuard, requestNavigation],
  );

  return (
    <UnsavedNavigationContext.Provider value={value}>
      {children}
    </UnsavedNavigationContext.Provider>
  );
}

export function useOptionalUnsavedNavigation() {
  return useContext(UnsavedNavigationContext);
}
