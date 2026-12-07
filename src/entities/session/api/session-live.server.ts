import 'server-only';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { fetchLiveInterviewPresenceKeys } from '@/shared/lib/supabase-server';
import { listInProgressSessionPresenceMap } from './session.repo.server';

function collectActiveSessionIds(
  inProgressMap: Map<string, string>,
  liveKeys: Set<string>,
): string[] {
  const activeSessionIds: string[] = [];
  for (const [sessionId, presenceKey] of inProgressMap.entries()) {
    if (liveKeys.has(presenceKey)) {
      activeSessionIds.push(sessionId);
    }
  }
  return activeSessionIds;
}

/**
 * Resolves database session IDs for respondents who currently hold an active
 * WebSocket Realtime Presence connection on `/i/[slug]/run`.
 * Returns `err(503)` when live verification fails while unfinished sessions exist.
 */
export async function resolveProtectedLiveSessionIds(
  fetchKeys: () => Promise<Set<string>> = fetchLiveInterviewPresenceKeys,
): Promise<Result<string[], AppError>> {
  const inProgressMap = await listInProgressSessionPresenceMap();
  if (inProgressMap.size === 0) {
    return ok([]);
  }

  try {
    return ok(collectActiveSessionIds(inProgressMap, await fetchKeys()));
  } catch (error) {
    return err(
      appError(
        ERROR_CODES.INTERNAL_ERROR,
        error instanceof Error
          ? `Gagal memverifikasi status responden aktif secara real-time: ${error.message}`
          : 'Gagal memverifikasi status responden aktif secara real-time.',
        503,
      ),
    );
  }
}

/**
 * Same lookup for read-only quota displays: fails safe by treating currently unfinished
 * sessions as protected when WebSocket verification is temporarily unavailable.
 */
export async function listLiveProtectedSessionIdsBestEffort(
  fetchKeys: () => Promise<Set<string>> = fetchLiveInterviewPresenceKeys,
): Promise<string[]> {
  const inProgressMap = await listInProgressSessionPresenceMap();
  if (inProgressMap.size === 0) {
    return [];
  }

  try {
    return collectActiveSessionIds(inProgressMap, await fetchKeys());
  } catch {
    return [...inProgressMap.keys()];
  }
}
