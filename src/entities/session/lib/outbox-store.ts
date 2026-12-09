import { get, set } from 'idb-keyval';
import { ApiHttpError } from '@/shared/api';
import { OUTBOX_BASE_BACKOFF_MS, OUTBOX_MAX_BACKOFF_MS } from '@/shared/config';

export function isNonRetryableOutboxError(error: unknown): boolean {
  if (error instanceof ApiHttpError) {
    return (
      error.status >= 400 &&
      error.status < 500 &&
      error.status !== 408 &&
      error.status !== 429
    );
  }
  return false;
}

export function extractOutboxErrorCode(error: unknown, fallback = 'sync_failed'): string {
  if (error instanceof ApiHttpError) return error.code;
  if (error instanceof Error && error.message.trim()) return error.message;
  return fallback;
}

export function computeOutboxBackoffMs(attempts: number): number {
  const baseDelay = Math.min(OUTBOX_MAX_BACKOFF_MS, OUTBOX_BASE_BACKOFF_MS * 2 ** attempts);
  const jitter = Math.round(Math.random() * 400);
  return baseDelay + jitter;
}

export interface KeyedStore<T> {
  read: (id: string) => Promise<T>;
  write: (id: string, value: T) => Promise<void>;
  subscribe: (id: string, listener: (value: T) => void) => () => void;
}

/**
 * Creates a resilient IndexedDB-backed store keyed by entity ID with in-memory fallback
 * for private browsing contexts and synchronous subscriber notifications.
 */
export function createIdbKeyedStore<T>(
  keyPrefix: string,
  normalize: (raw: unknown, memoryFallback: T | undefined) => T,
): KeyedStore<T> {
  const memoryStore = new Map<string, T>();
  const listeners = new Map<string, Set<(value: T) => void>>();

  function storageKey(id: string): string {
    return `${keyPrefix}${id}`;
  }

  function notify(id: string, value: T) {
    const subs = listeners.get(id);
    if (!subs) return;
    for (const cb of subs) cb(value);
  }

  async function read(id: string): Promise<T> {
    const key = storageKey(id);
    const fallback = memoryStore.get(key);
    try {
      const raw = await get<unknown>(key);
      return normalize(raw, fallback);
    } catch {
      return normalize(undefined, fallback);
    }
  }

  async function write(id: string, value: T): Promise<void> {
    const key = storageKey(id);
    memoryStore.set(key, value);
    try {
      await set(key, value);
    } catch {
      // Keep memory fallback when IndexedDB is unavailable in private browsing modes.
    }
    notify(id, value);
  }

  function subscribe(id: string, listener: (value: T) => void): () => void {
    let subs = listeners.get(id);
    if (!subs) {
      subs = new Set();
      listeners.set(id, subs);
    }
    subs.add(listener);
    void read(id).then(listener);
    return () => {
      subs?.delete(listener);
    };
  }

  return { read, write, subscribe };
}
