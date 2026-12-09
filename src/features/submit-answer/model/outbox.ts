'use client';

import { OUTBOX_DB_KEY_PREFIX } from '@/shared/config';
import {
  computeOutboxBackoffMs,
  createIdbKeyedStore,
  extractOutboxErrorCode,
  isNonRetryableOutboxError,
} from '@/entities/session';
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

const activeFlushes = new Map<string, Promise<void>>();
const retryTimers = new Map<string, ReturnType<typeof setTimeout>>();

const answerOutboxStore = createIdbKeyedStore<OutboxEntry[]>(
  OUTBOX_DB_KEY_PREFIX,
  (raw, fallback) => (Array.isArray(raw) ? (raw as OutboxEntry[]) : (fallback ?? [])),
);

export async function getOutboxAnswerAudioBlob(
  sessionId: string,
  answerId: string,
): Promise<Blob | null> {
  const entries = await answerOutboxStore.read(sessionId);
  const match = entries.find((e) => e.answerId === answerId);
  return match?.audioBlob ?? null;
}

export function subscribeOutbox(
  sessionId: string,
  cb: (entries: OutboxEntry[]) => void,
): () => void {
  return answerOutboxStore.subscribe(sessionId, cb);
}

export async function enqueueOutboxAnswer(input: {
  sessionId: string;
  payload: CommitAnswerRequest;
  audioBlob: Blob | null;
  audioMime: string;
  audioDurationMs?: number;
  audioUploaded: boolean;
}): Promise<void> {
  const existing = await answerOutboxStore.read(input.sessionId);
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

  await answerOutboxStore.write(input.sessionId, [...filtered, entry]);
  void flushOutbox(input.sessionId);
}

export async function retryFailedOutbox(sessionId: string): Promise<void> {
  const entries = await answerOutboxStore.read(sessionId);
  const updated = entries.map((e) =>
    e.status === 'failed' ? { ...e, status: 'pending' as const, lastError: null } : e,
  );
  await answerOutboxStore.write(sessionId, updated);
  await flushOutbox(sessionId);
}

export async function flushOutbox(sessionId: string): Promise<void> {
  const existing = activeFlushes.get(sessionId);
  if (existing) return existing;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

  const pendingTimer = retryTimers.get(sessionId);
  if (pendingTimer) {
    clearTimeout(pendingTimer);
    retryTimers.delete(sessionId);
  }

  const runPromise = (async () => {
    while (true) {
      const queue = await answerOutboxStore.read(sessionId);
      const next = queue.find((e) => e.status !== 'failed');
      if (!next) break;

      try {
        let updatedPayload = next.payload;
        if (!next.audioUploaded && next.audioBlob) {
          await answerOutboxStore.write(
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
              provider: uploaded.provider,
              path: uploaded.path,
              mime: uploaded.mime,
              durationMs: next.payload.audio?.durationMs ?? next.audioDurationMs ?? 0,
              sizeBytes: uploaded.sizeBytes,
            },
          };

          const afterUpload = await answerOutboxStore.read(sessionId);
          await answerOutboxStore.write(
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
          await answerOutboxStore.write(
            sessionId,
            queue.map((e) =>
              e.answerId === next.answerId ? { ...e, status: 'committing' as const } : e,
            ),
          );
        }

        await commitAnswerClient(sessionId, updatedPayload);

        const afterCommit = await answerOutboxStore.read(sessionId);
        await answerOutboxStore.write(
          sessionId,
          afterCommit.filter((e) => e.answerId !== next.answerId),
        );
      } catch (error) {
        const currentQueue = await answerOutboxStore.read(sessionId);
        const attempts = next.attempts + 1;
        const message = extractOutboxErrorCode(error);

        if (isNonRetryableOutboxError(error)) {
          await answerOutboxStore.write(
            sessionId,
            currentQueue.map((e) =>
              e.answerId === next.answerId
                ? { ...e, status: 'failed' as const, attempts, lastError: message }
                : e,
            ),
          );
          break;
        }

        await answerOutboxStore.write(
          sessionId,
          currentQueue.map((e) =>
            e.answerId === next.answerId
              ? { ...e, status: 'pending' as const, attempts, lastError: message }
              : e,
          ),
        );

        retryTimers.set(
          sessionId,
          setTimeout(() => {
            void flushOutbox(sessionId);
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

export async function waitForAnswerOutboxSettled(sessionId: string): Promise<boolean> {
  const inflight = activeFlushes.get(sessionId);
  if (inflight) {
    await inflight;
  }
  await flushOutbox(sessionId);
  const remaining = await answerOutboxStore.read(sessionId);
  return remaining.length === 0;
}
