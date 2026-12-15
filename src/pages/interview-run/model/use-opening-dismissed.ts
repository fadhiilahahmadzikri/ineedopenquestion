'use client';

import { useCallback, useSyncExternalStore } from 'react';

const OPENING_DISMISSED_KEY_PREFIX = 'oq:opening_dismissed:';
const OPENING_DISMISSED_EVENT = 'oq:opening_dismissed_change';

function subscribeOpeningDismissed(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(OPENING_DISMISSED_EVENT, onStoreChange);
  window.addEventListener('storage', onStoreChange);
  return () => {
    window.removeEventListener(OPENING_DISMISSED_EVENT, onStoreChange);
    window.removeEventListener('storage', onStoreChange);
  };
}

export function useOpeningDismissed(sessionId: string): {
  dismissed: boolean;
  dismiss: () => void;
} {
  const dismissed = useSyncExternalStore(
    subscribeOpeningDismissed,
    () => {
      try {
        return window.sessionStorage.getItem(`${OPENING_DISMISSED_KEY_PREFIX}${sessionId}`) === '1';
      } catch {
        return false;
      }
    },
    () => false,
  );

  const dismiss = useCallback(() => {
    if (typeof window === 'undefined') return;
    try {
      window.sessionStorage.setItem(`${OPENING_DISMISSED_KEY_PREFIX}${sessionId}`, '1');
      window.dispatchEvent(new Event(OPENING_DISMISSED_EVENT));
    } catch {
      // Ignore storage access restrictions.
    }
  }, [sessionId]);

  return { dismissed, dismiss };
}
