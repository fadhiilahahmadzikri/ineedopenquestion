import * as React from 'react';

const MOBILE_BREAKPOINT = 768;
const BUILDER_DESKTOP_BREAKPOINT = 1024;
const QUERY = `(max-width: ${MOBILE_BREAKPOINT - 1}px)`;
const COMPACT_BUILDER_QUERY = `(max-width: ${BUILDER_DESKTOP_BREAKPOINT - 1}px)`;

function subscribeQuery(query: string, callback: () => void): () => void {
  const mql = window.matchMedia(query);
  mql.addEventListener('change', callback);
  window.addEventListener('resize', callback);
  return () => {
    mql.removeEventListener('change', callback);
    window.removeEventListener('resize', callback);
  };
}

function subscribe(callback: () => void): () => void {
  return subscribeQuery(QUERY, callback);
}

function getSnapshot(): boolean {
  return window.innerWidth < MOBILE_BREAKPOINT;
}

function subscribeCompactBuilder(callback: () => void): () => void {
  return subscribeQuery(COMPACT_BUILDER_QUERY, callback);
}

function getCompactBuilderSnapshot(): boolean {
  return window.innerWidth < BUILDER_DESKTOP_BREAKPOINT;
}

function getServerSnapshot(): boolean {
  return false;
}

export function useIsMobile(): boolean {
  return React.useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useIsCompactBuilder(): boolean {
  return React.useSyncExternalStore(
    subscribeCompactBuilder,
    getCompactBuilderSnapshot,
    getServerSnapshot,
  );
}
