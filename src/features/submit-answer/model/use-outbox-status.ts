'use client';

import { useEffect, useState } from 'react';
import {
  flushOutbox,
  retryFailedOutbox,
  subscribeOutbox,
  type OutboxEntry,
} from './outbox';

export function useOutboxStatus(sessionId: string) {
  const [entries, setEntries] = useState<OutboxEntry[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeOutbox(sessionId, setEntries);
    const triggerFlush = () => void flushOutbox(sessionId);

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerFlush();
      }
    };

    window.addEventListener('online', triggerFlush);
    document.addEventListener('visibilitychange', onVisibility);
    triggerFlush();

    return () => {
      unsubscribe();
      window.removeEventListener('online', triggerFlush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [sessionId]);

  const pendingCount = entries.filter((e) => e.status !== 'failed').length;
  const failedEntries = entries.filter((e) => e.status === 'failed');

  useEffect(() => {
    if (entries.length === 0) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [entries.length]);

  return {
    entries,
    pendingCount,
    failedCount: failedEntries.length,
    firstFailedCode: failedEntries[0]?.lastError ?? null,
    isIdle: entries.length === 0,
    retry: () => void retryFailedOutbox(sessionId),
  };
}
