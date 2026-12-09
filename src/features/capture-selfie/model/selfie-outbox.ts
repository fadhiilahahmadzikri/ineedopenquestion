'use client';

import { SELFIE_OUTBOX_DB_KEY_PREFIX } from '@/shared/config';
import {
  computeOutboxBackoffMs,
  createIdbKeyedStore,
  extractOutboxErrorCode,
  isNonRetryableOutboxError,
} from '@/entities/session';
import { uploadAndCommitSelfieClient } from '../api/selfie.client';

export type SelfieOutboxStatus = 'pending' | 'uploading' | 'failed';

export interface SelfieOutboxEntry {
  sessionId: string;
  blob: Blob;
  mime: 'image/webp' | 'image/jpeg' | 'image/png';
  status: SelfieOutboxStatus;
  attempts: number;
  lastError: string | null;
  createdAt: number;
}

const activeFlushes = new Map<string, Promise<void>>();
const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();
const localPreviewUrls = new Map<string, string>();
const previewListeners = new Map<string, Set<(url: string | null) => void>>();

const selfieOutboxStore = createIdbKeyedStore<SelfieOutboxEntry | null>(
  SELFIE_OUTBOX_DB_KEY_PREFIX,
  (raw, fallback) =>
    raw && typeof raw === 'object' && 'sessionId' in raw
      ? (raw as SelfieOutboxEntry)
      : (fallback ?? null),
);

function setLocalPreviewUrl(sessionId: string, blob: Blob | null): string | null {
  const prev = localPreviewUrls.get(sessionId);
  if (prev) {
    URL.revokeObjectURL(prev);
    localPreviewUrls.delete(sessionId);
  }
  const next = blob ? URL.createObjectURL(blob) : null;
  if (next) {
    localPreviewUrls.set(sessionId, next);
  }
  const subs = previewListeners.get(sessionId);
  if (subs) {
    for (const cb of subs) cb(next);
  }
  return next;
}

export function subscribeSelfieLocalPreview(
  sessionId: string,
  cb: (url: string | null) => void,
): () => void {
  let subs = previewListeners.get(sessionId);
  if (!subs) {
    subs = new Set();
    previewListeners.set(sessionId, subs);
  }
  subs.add(cb);
  cb(localPreviewUrls.get(sessionId) ?? null);
  return () => {
    subs?.delete(cb);
  };
}

export function subscribeSelfieOutbox(
  sessionId: string,
  cb: (entry: SelfieOutboxEntry | null) => void,
): () => void {
  return selfieOutboxStore.subscribe(sessionId, (entry) => {
    if (entry?.blob && !localPreviewUrls.has(sessionId)) {
      setLocalPreviewUrl(sessionId, entry.blob);
    }
    cb(entry);
  });
}

export async function enqueueSelfieUpload(input: {
  sessionId: string;
  blob: Blob;
  mime: 'image/webp' | 'image/jpeg' | 'image/png';
}): Promise<{ previewUrl: string }> {
  const previewUrl = setLocalPreviewUrl(input.sessionId, input.blob) ?? '';

  const entry: SelfieOutboxEntry = {
    sessionId: input.sessionId,
    blob: input.blob,
    mime: input.mime,
    status: 'pending',
    attempts: 0,
    lastError: null,
    createdAt: Date.now(),
  };

  const pendingTimer = retryTimers.get(input.sessionId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    retryTimers.delete(input.sessionId);
  }

  await selfieOutboxStore.write(input.sessionId, entry);
  void flushSelfieOutbox(input.sessionId);

  return { previewUrl };
}

export async function flushSelfieOutbox(sessionId: string): Promise<void> {
  const existingFlush = activeFlushes.get(sessionId);
  if (existingFlush) return existingFlush;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const pendingTimer = retryTimers.get(sessionId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    retryTimers.delete(sessionId);
  }

  const runPromise = (async () => {
    while (true) {
      const current = await selfieOutboxStore.read(sessionId);
      if (!current || current.status === 'failed') break;
      const queuedCreatedAt = current.createdAt;

      await selfieOutboxStore.write(sessionId, {
        ...current,
        status: 'uploading',
      });

      try {
        await uploadAndCommitSelfieClient(sessionId, current.blob, current.mime);

        const latest = await selfieOutboxStore.read(sessionId);
        // Only clear if not superseded by a newer capture while this upload was in flight.
        if (latest && latest.createdAt === queuedCreatedAt) {
          await selfieOutboxStore.write(sessionId, null);
        }
        break;
      } catch (error) {
        const latest = await selfieOutboxStore.read(sessionId);
        if (!latest || latest.createdAt !== queuedCreatedAt) {
          continue;
        }

        const attempts = latest.attempts + 1;
        const message = extractOutboxErrorCode(error);

        if (isNonRetryableOutboxError(error)) {
          await selfieOutboxStore.write(sessionId, {
            ...latest,
            status: 'failed',
            attempts,
            lastError: message,
          });
          break;
        }

        await selfieOutboxStore.write(sessionId, {
          ...latest,
          status: 'pending',
          attempts,
          lastError: message,
        });

        retryTimers.set(
          sessionId,
          setTimeout(() => {
            void flushSelfieOutbox(sessionId);
          }, computeOutboxBackoffMs(attempts)),
        );
        break;
      }
    }
  })().finally(() => {
    activeFlushes.delete(sessionId);
  });

  activeFlushes.set(sessionId, runPromise);
  return runPromise;
}

export async function retryFailedSelfieOutbox(sessionId: string): Promise<void> {
  const entry = await selfieOutboxStore.read(sessionId);
  if (!entry) return;
  await selfieOutboxStore.write(sessionId, {
    ...entry,
    status: 'pending',
    lastError: null,
  });
  await flushSelfieOutbox(sessionId);
}

/**
 * Ensures any pending background selfie upload finishes committing before final session completion,
 * preventing server 409 session_closed races when a respondent clicks Submit rapidly.
 */
export async function waitForSelfieOutboxSettled(
  sessionId: string,
): Promise<{ ok: true } | { ok: false; errorCode: string }> {
  const inflight = activeFlushes.get(sessionId);
  if (inflight) {
    await inflight;
  }

  let current = await selfieOutboxStore.read(sessionId);
  if (!current) return { ok: true };

  if (current.status !== 'failed') {
    await flushSelfieOutbox(sessionId);
    current = await selfieOutboxStore.read(sessionId);
  }

  if (!current) return { ok: true };
  return { ok: false, errorCode: current.lastError ?? 'selfie_upload_failed' };
}
