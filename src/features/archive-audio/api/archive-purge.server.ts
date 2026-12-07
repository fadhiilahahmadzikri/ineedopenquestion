import 'server-only';
import type { AudioStorageStats, SupabaseDatabaseQuotaStats } from '@/entities/answer';
import {
  deleteBackedUpSessionsTx,
  getAudioStorageStats,
  getSupabaseDatabaseQuotaStats,
  listPurgeableBackedUpSessions,
} from '@/entities/answer/server';
import { AUDIO_BUCKET_NAME } from '@/shared/config';
import { serverLogger } from '@/shared/lib/logger';
import { removeBucketObjects } from '@/shared/lib/supabase-server';
import type { PurgeBackedUpSessionsInput } from './contracts';

export interface PurgeBackedUpSessionsDeps {
  removeAudio: (paths: string[]) => Promise<void>;
}

export interface PurgeBackedUpSessionsResult {
  deletedSessions: number;
  deletedAnswers: number;
  deletedAudioFiles: number;
  stats: AudioStorageStats;
  dbStats: SupabaseDatabaseQuotaStats;
}

const DEFAULT_PURGE_DEPS: PurgeBackedUpSessionsDeps = {
  removeAudio: async (paths) => {
    if (paths.length === 0) return;
    await removeBucketObjects(AUDIO_BUCKET_NAME, paths);
  },
};

/**
 * Purges backed-up completed/abandoned sessions and any remaining Storage audio files.
 * In-progress sessions and unbacked-up answers are excluded at both query and transaction levels.
 */
export async function purgeBackedUpSessionsUseCase(
  input: PurgeBackedUpSessionsInput,
  deps: PurgeBackedUpSessionsDeps = DEFAULT_PURGE_DEPS,
): Promise<PurgeBackedUpSessionsResult> {
  const candidates = await listPurgeableBackedUpSessions({
    ...(input.interviewIds ? { interviewIds: input.interviewIds } : {}),
    ...(typeof input.olderThanDays === 'number' ? { olderThanDays: input.olderThanDays } : {}),
    limit: 500,
  });

  if (candidates.length === 0) {
    const [stats, dbStats] = await Promise.all([
      getAudioStorageStats(),
      getSupabaseDatabaseQuotaStats(),
    ]);
    return {
      deletedSessions: 0,
      deletedAnswers: 0,
      deletedAudioFiles: 0,
      stats,
      dbStats,
    };
  }

  const audioPaths = [...new Set(candidates.flatMap((c) => c.audioPaths))];
  if (audioPaths.length > 0) {
    await deps.removeAudio(audioPaths);
  }

  const deleted = await deleteBackedUpSessionsTx(candidates.map((c) => c.sessionId));

  serverLogger.info('Purged backed-up sessions and answers from Supabase', {
    deletedSessions: deleted.deletedSessions,
    deletedAnswers: deleted.deletedAnswers,
    deletedAudioFiles: audioPaths.length,
    scopedInterviews: input.interviewIds?.length ?? 0,
  });

  const [stats, dbStats] = await Promise.all([
    getAudioStorageStats(),
    getSupabaseDatabaseQuotaStats(),
  ]);

  return {
    deletedSessions: deleted.deletedSessions,
    deletedAnswers: deleted.deletedAnswers,
    deletedAudioFiles: audioPaths.length,
    stats,
    dbStats,
  };
}
