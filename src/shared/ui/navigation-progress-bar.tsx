'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { cn } from '@/shared/lib/utils';

const TRICKLE_STEP_MS = 180;
const COMPLETE_HOLD_MS = 180;
const SAFETY_TIMEOUT_MS = 10000;

function normalizePathAndSearch(url: URL): string {
  return `${url.pathname}${url.search}`;
}

function shouldTrackAnchorNavigation(anchor: HTMLAnchorElement, event: MouseEvent): boolean {
  if (event.defaultPrevented || event.button !== 0) return false;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false;
  if (anchor.hasAttribute('download')) return false;

  const target = anchor.getAttribute('target');
  if (target && target !== '_self') return false;

  const rawHref = anchor.getAttribute('href');
  if (!rawHref || rawHref.startsWith('#')) return false;

  try {
    const resolved = new URL(anchor.href, window.location.href);
    if (resolved.origin !== window.location.origin) return false;
    return (
      normalizePathAndSearch(resolved) !==
      `${window.location.pathname}${window.location.search}`
    );
  } catch {
    return false;
  }
}

/**
 * YouTube-style indeterminate top progress bar across Next.js App Router navigations
 * (tracks internal links, programmatic router.push/replace, and browser back/forward).
 */
export function NavigationProgressBar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeKey = `${pathname ?? ''}?${searchParams?.toString() ?? ''}`;

  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  const activeRef = useRef(false);
  const lastRouteRef = useRef(routeKey);
  const trickleTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (trickleTimerRef.current !== null) {
      window.clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const completeNavigation = useCallback(() => {
    if (!activeRef.current) return;
    activeRef.current = false;
    clearTimers();
    setProgress(100);
    hideTimerRef.current = window.setTimeout(() => {
      setVisible(false);
      finishTimerRef.current = window.setTimeout(() => {
        setProgress(0);
      }, 150);
    }, COMPLETE_HOLD_MS);
  }, [clearTimers]);

  const startNavigation = useCallback(() => {
    clearTimers();
    activeRef.current = true;
    setVisible(true);
    setProgress((prev) => (prev > 12 && prev < 92 ? prev : 16));

    trickleTimerRef.current = window.setInterval(() => {
      setProgress((prev) => {
        if (prev >= 86) return Math.min(92, prev + 0.35);
        const step = prev < 45 ? 11 : prev < 70 ? 5.5 : 2;
        return Math.min(86, prev + step);
      });
    }, TRICKLE_STEP_MS);

    safetyTimerRef.current = window.setTimeout(() => {
      completeNavigation();
    }, SAFETY_TIMEOUT_MS);
  }, [clearTimers, completeNavigation]);

  useEffect(() => {
    if (routeKey !== lastRouteRef.current) {
      lastRouteRef.current = routeKey;
      const timerId = window.setTimeout(completeNavigation, 0);
      return () => window.clearTimeout(timerId);
    }
    return undefined;
  }, [completeNavigation, routeKey]);

  useEffect(() => {
    const handleDocumentClick = (event: MouseEvent) => {
      const targetEl = event.target instanceof Element ? event.target : null;
      const anchor = targetEl?.closest('a[href]');
      if (anchor instanceof HTMLAnchorElement && shouldTrackAnchorNavigation(anchor, event)) {
        startNavigation();
      }
    };

    const handlePopState = () => {
      startNavigation();
    };

    const originalPushState = window.history.pushState.bind(window.history);
    let pendingAsyncStart: number | null = null;

    window.history.pushState = (data: unknown, unused: string, url?: string | URL | null) => {
      const prevRoute = `${window.location.pathname}${window.location.search}`;
      originalPushState(data, unused, url);
      if (url) {
        try {
          const nextUrl = new URL(String(url), window.location.href);
          if (normalizePathAndSearch(nextUrl) !== prevRoute) {
            if (pendingAsyncStart !== null) window.clearTimeout(pendingAsyncStart);
            pendingAsyncStart = window.setTimeout(() => {
              pendingAsyncStart = null;
              startNavigation();
            }, 0);
          }
        } catch {
          // Ignore malformed history state URLs.
        }
      }
    };

    document.addEventListener('click', handleDocumentClick, true);
    window.addEventListener('popstate', handlePopState);

    return () => {
      if (pendingAsyncStart !== null) window.clearTimeout(pendingAsyncStart);
      window.history.pushState = originalPushState;
      document.removeEventListener('click', handleDocumentClick, true);
      window.removeEventListener('popstate', handlePopState);
      clearTimers();
    };
  }, [clearTimers, startNavigation]);

  return (
    <div
      data-slot="navigation-progress-bar"
      aria-hidden="true"
      className={cn(
        'pointer-events-none fixed inset-x-0 top-0 z-[100] h-[2.5px] transition-opacity duration-200',
        visible ? 'opacity-100' : 'opacity-0',
      )}
    >
      <div
        className="relative h-full bg-gradient-to-r from-[#2563eb] via-[#38bdf8] to-[#93c5fd] shadow-[0_0_10px_rgba(56,189,248,0.7)] transition-[width] duration-200 ease-out"
        style={{ width: `${progress}%` }}
      >
        <span className="absolute top-0 right-0 h-full w-16 bg-gradient-to-r from-transparent to-white/75 blur-[1px]" />
      </div>
    </div>
  );
}
