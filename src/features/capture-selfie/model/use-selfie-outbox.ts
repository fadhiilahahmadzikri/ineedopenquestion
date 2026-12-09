'use client';

import { useEffect, useState } from 'react';
import {
  flushSelfieOutbox,
  retryFailedSelfieOutbox,
  subscribeSelfieLocalPreview,
  subscribeSelfieOutbox,
  waitForSelfieOutboxSettled,
  type SelfieOutboxEntry,
} from './selfie-outbox';

export function useSelfieOutboxStatus(sessionId: string) {
  const [entry, setEntry] = useState<SelfieOutboxEntry | null>(null);
  const [localPreviewUrl, setLocalPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    const unsubEntry = subscribeSelfieOutbox(sessionId, setEntry);
    const unsubPreview = subscribeSelfieLocalPreview(sessionId, setLocalPreviewUrl);
    const triggerFlush = () => void flushSelfieOutbox(sessionId);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') triggerFlush();
    };

    window.addEventListener('online', triggerFlush);
    document.addEventListener('visibilitychange', onVisibility);
    triggerFlush();

    return () => {
      unsubEntry();
      unsubPreview();
      window.removeEventListener('online', triggerFlush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [sessionId]);

  useEffect(() => {
    if (!entry) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [entry]);

  return {
    hasPending: Boolean(entry && entry.status !== 'failed'),
    hasFailed: entry?.status === 'failed',
    errorCode: entry?.status === 'failed' ? entry.lastError : null,
    localPreviewUrl,
    retry: () => retryFailedSelfieOutbox(sessionId),
    waitUntilSettled: () => waitForSelfieOutboxSettled(sessionId),
  };
}
