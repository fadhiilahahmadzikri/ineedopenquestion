'use client';

import { get, set } from 'idb-keyval';
import { ApiHttpError } from '@/shared/api';
import {
  OUTBOX_BASE_BACKOFF_MS,
  OUTBOX_DB_KEY_PREFIX,
  OUTBOX_MAX_BACKOFF_MS,
} from '@/shared/config';
import { commitAnswerClient } from '../api/commit.client';
import type { CommitAnswerRequest } from '../api/contracts';
import { uploadAnswerAudio } from '../api/upload.client';

export type OutboxEntryStatus = 'pending' | 'uploading' | 'committing' | 'failed';

export interface OutboxEntry {
  seq: number;
  sessionId: string;
  answerId: string;
  payload: CommitAnswerRequest;
  audioBlob: Blob | null;
  audioMime: string;
  audioDurationMs?: number;
  audioUploaded: boolean;
  status: OutboxEntryStatus;
  attempts: number;
  lastError: string | null;
  createdAt: number;
}

type OutboxListener = (entries: OutboxEntry[]) => void;

const memoryStore = new Map<string, OutboxEntry[]>();
const listeners = new Map<string, Set<OutboxListener>>();
const flushingSessions = new Set<string>();
const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();

function storeKey(sessionId: string): string {
  return `${OUTBOX_DB_KEY_PREFIX}${sessionId}`;
}

async function readQueue(sessionId: string): Promise<OutboxEntry[]> {
  const key = storeKey(sessionId);
  try {
    const items = await get<OutboxEntry[]>(key);
    return Array.isArray(items) ? items : memoryStore.get(key) ?? [];
  } catch {
    return memoryStore.get(key) ?? [];
  }
}

async function writeQueue(sessionId: string, entries: OutboxEntry[]): Promise<void> {
  const key = storeKey(sessionId);
  memoryStore.set(key, entries);
  try {
    await set(key, entries);
  } catch {
    // Keep memory fallback when IndexedDB is unavailable in private browsing modes.
  }
  notify(sessionId, entries);
}

function notify(sessionId: string, entries: OutboxEntry[]) {
  const subs = listeners.get(sessionId);
  if (!subs) return;
  for (const cb of subs) cb(entries);
}

export async function getOutboxAnswerAudioBlob(
  sessionId: string,
  answerId: string,
): Promise<Blob | null> {
  const entries = await readQueue(sessionId);
  const match = entries.find((e) => e.answerId === answerId);
  return match?.audioBlob ?? null;
}

export function subscribeOutbox(sessionId: string, cb: OutboxListener): () => void {
  let setForSession = listeners.get(sessionId);
  if (!setForSession) {
    setForSession = new Set();
    listeners.set(sessionId, setForSession);
  }
  setForSession.add(cb);
  void readQueue(sessionId).then(cb);
  return () => {
    setForSession?.delete(cb);
  };
}

export async function enqueueOutboxAnswer(input: {
  sessionId: string;
  payload: CommitAnswerRequest;
  audioBlob: Blob | null;
  audioMime: string;
  audioDurationMs?: number;
  audioUploaded: boolean;
}): Promise<void> {
  const existing = await readQueue(input.sessionId);
  const filtered = existing.filter((e) => e.answerId !== input.payload.answerId);
  const nextSeq = filtered.reduce((max, e) => Math.max(max, e.seq), 0) + 1;

  const entry: OutboxEntry = {
    seq: nextSeq,
    sessionId: input.sessionId,
    answerId: input.payload.answerId,
    payload: input.payload,
    audioBlob: input.audioBlob,
    audioMime: input.audioMime,
    audioDurationMs: input.audioDurationMs,
    audioUploaded: input.audioUploaded,
    status: 'pending',
    attempts: 0,
    lastError: null,
    createdAt: Date.now(),
  };

  await writeQueue(input.sessionId, [...filtered, entry]);
  void flushOutbox(input.sessionId);
}

export async function retryFailedOutbox(sessionId: string): Promise<void> {
  const entries = await readQueue(sessionId);
  const updated = entries.map((e) =>
    e.status === 'failed' ? { ...e, status: 'pending' as const, lastError: null } : e,
  );
  await writeQueue(sessionId, updated);
  await flushOutbox(sessionId);
}

function isNonRetryableError(error: unknown): boolean {
  if (error instanceof ApiHttpError) {
    return error.status >= 400 && error.status < 500 && error.status !== 408 && error.status !== 429;
  }
  return false;
}

export async function flushOutbox(sessionId: string): Promise<void> {
  if (flushingSessions.has(sessionId)) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  flushingSessions.add(sessionId);
  const pendingTimer = retryTimers.get(sessionId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    retryTimers.delete(sessionId);
  }

  try {
    while (true) {
      const queue = await readQueue(sessionId);
      const next = queue.find((e) => e.status !== 'failed');
      if (!next) break;

      try {
        let updatedPayload = next.payload;
        if (!next.audioUploaded && next.audioBlob) {
          await writeQueue(
            sessionId,
            queue.map((e) =>
              e.answerId === next.answerId ? { ...e, status: 'uploading' as const } : e,
            ),
          );
          const uploaded = await uploadAnswerAudio(
            sessionId,
            next.answerId,
            next.audioBlob,
            next.audioMime,
          );
          updatedPayload = {
            ...next.payload,
            audio: {
              path: uploaded.path,
              mime: uploaded.mime,
              durationMs: next.payload.audio?.durationMs ?? next.audioDurationMs ?? 0,
              sizeBytes: uploaded.sizeBytes,
            },
          };

          const afterUpload = await readQueue(sessionId);
          await writeQueue(
            sessionId,
            afterUpload.map((e) =>
              e.answerId === next.answerId
                ? {
                    ...e,
                    payload: updatedPayload,
                    audioUploaded: true,
                    status: 'committing' as const,
                  }
                : e,
            ),
          );
        } else {
          await writeQueue(
            sessionId,
            queue.map((e) =>
              e.answerId === next.answerId ? { ...e, status: 'committing' as const } : e,
            ),
          );
        }

        await commitAnswerClient(sessionId, updatedPayload);

        const afterCommit = await readQueue(sessionId);
        await writeQueue(
          sessionId,
          afterCommit.filter((e) => e.answerId !== next.answerId),
        );
      } catch (error) {
        const currentQueue = await readQueue(sessionId);
        const attempts = next.attempts + 1;
        const message =
          error instanceof ApiHttpError
            ? error.code
            : error instanceof Error
              ? error.message
              : 'sync_failed';

        if (isNonRetryableError(error)) {
          await writeQueue(
            sessionId,
            currentQueue.map((e) =>
              e.answerId === next.answerId
                ? { ...e, status: 'failed' as const, attempts, lastError: message }
                : e,
            ),
          );
          break;
        }

        await writeQueue(
          sessionId,
          currentQueue.map((e) =>
            e.answerId === next.answerId
              ? { ...e, status: 'pending' as const, attempts, lastError: message }
              : e,
          ),
        );

        const baseDelay = Math.min(OUTBOX_MAX_BACKOFF_MS, OUTBOX_BASE_BACKOFF_MS * 2 ** attempts);
        const jitter = Math.round(Math.random() * 400);
        retryTimers.set(
          sessionId,
          setTimeout(() => {
            void flushOutbox(sessionId);
          }, baseDelay + jitter),
        );
        break;
      }
    }
  } finally {
    flushingSessions.delete(sessionId);
  }
}
