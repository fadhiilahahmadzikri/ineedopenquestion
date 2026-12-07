import 'server-only';
import type { AudioStorageStats, SupabaseDatabaseQuotaStats } from '@/entities/answer';
import {
  deleteBackedUpSessionsTx,
  getAudioStorageStats,
  getSupabaseDatabaseQuotaStats,
  listPurgeableBackedUpSessions,
} from '@/entities/answer/server';
import { resolveProtectedLiveSessionIds } from '@/entities/session/server';
import { AUDIO_BUCKET_NAME } from '@/shared/config';
import type { AppError } from '@/shared/lib/errors';
import { serverLogger } from '@/shared/lib/logger';
import { ok, type Result } from '@/shared/lib/result';
import { removeBucketObjects } from '@/shared/lib/supabase-server';
import type { PurgeBackedUpSessionsInput } from './contracts';

export interface PurgeBackedUpSessionsDeps {
  removeAudio: (paths: string[]) => Promise<void>;
  resolveProtectedSessions?: () => Promise<Result<string[], AppError>>;
}

export interface PurgeBackedUpSessionsResult {
  deletedSessions: number;
  deletedAnswers: number;
  deletedAudioFiles: number;
  protectedActiveSessionsCount: number;
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
}

const DEFAULT_PURGE_DEPS: PurgeBackedUpSessionsDeps = {
  removeAudio: async (paths) => {
    if (paths.length === 0) return;
    await removeBucketObjects(AUDIO_BUCKET_NAME, paths);
  },
  resolveProtectedSessions: resolveProtectedLiveSessionIds,
};

/**
 * Purges non-live sessions whose audio is backed up (or 0-answer empty sessions),
 * protecting only respondents currently holding an active WebSocket presence connection.
 */
export async function purgeBackedUpSessionsUseCase(
  input: PurgeBackedUpSessionsInput,
  deps: PurgeBackedUpSessionsDeps = DEFAULT_PURGE_DEPS,
): Promise<Result<PurgeBackedUpSessionsResult, AppError>> {
  const resolveProtected = deps.resolveProtectedSessions ?? resolveProtectedLiveSessionIds;
  const protectedRes = await resolveProtected();
  if (!protectedRes.ok) {
    return protectedRes;
  }

  const protectedSessionIds = protectedRes.value;
  const candidates = await listPurgeableBackedUpSessions({
    ...(input.interviewIds ? { interviewIds: input.interviewIds } : {}),
    ...(typeof input.olderThanDays === 'number' ? { olderThanDays: input.olderThanDays } : {}),
    protectedSessionIds,
    limit: 500,
  });

  if (candidates.length === 0) {
    const [stats, dbStats] = await Promise.all([
      getAudioStorageStats(undefined, protectedSessionIds),
      getSupabaseDatabaseQuotaStats(protectedSessionIds),
    ]);
    return ok({
      deletedSessions: 0,
      deletedAnswers: 0,
      deletedAudioFiles: 0,
      protectedActiveSessionsCount: protectedSessionIds.length,
      stats,
      dbStats,
    });
  }

  const audioPaths = [...new Set(candidates.flatMap((c) => c.audioPaths))];
  if (audioPaths.length > 0) {
    await deps.removeAudio(audioPaths);
  }

  const deleted = await deleteBackedUpSessionsTx(
    candidates.map((c) => c.sessionId),
    protectedSessionIds,
  );

  serverLogger.info('Purged non-live backed-up sessions and answers from Supabase', {
    deletedSessions: deleted.deletedSessions,
    deletedAnswers: deleted.deletedAnswers,
    deletedAudioFiles: audioPaths.length,
    protectedActiveSessionsCount: protectedSessionIds.length,
    scopedInterviews: input.interviewIds?.length ?? 0,
  });

  const [stats, dbStats] = await Promise.all([
    getAudioStorageStats(undefined, protectedSessionIds),
    getSupabaseDatabaseQuotaStats(protectedSessionIds),
  ]);

  return ok({
    deletedSessions: deleted.deletedSessions,
    deletedAnswers: deleted.deletedAnswers,
    deletedAudioFiles: audioPaths.length,
    protectedActiveSessionsCount: protectedSessionIds.length,
    stats,
    dbStats,
  });
}
