import 'server-only';
import {
  listAllReferencedAudioPaths,
  listAudioPathsForSession,
} from '@/entities/answer/server';
import {
  deleteSessionRow,
  findExpiredSessionsForRetention,
} from '@/entities/session/server';
import { AUDIO_BUCKET_NAME, AUDIO_ORPHAN_MIN_AGE_HOURS } from '@/shared/config';
import { serverLogger } from '@/shared/lib/logger';
import { listOrphanBucketObjects, removeBucketObjects } from '@/shared/lib/supabase-server';

export async function deleteSessionAndAudioUseCase(sessionId: string): Promise<void> {
  const paths = await listAudioPathsForSession(sessionId);
  await removeBucketObjects(AUDIO_BUCKET_NAME, paths);
  await deleteSessionRow(sessionId);
}

export async function runRetentionCleanupUseCase(): Promise<{
  deletedSessions: number;
  deletedOrphanObjects: number;
}> {
  const expired = await findExpiredSessionsForRetention();
  for (const item of expired) {
    await removeBucketObjects(AUDIO_BUCKET_NAME, item.audioPaths);
    await deleteSessionRow(item.sessionId);
  }

  // Sweep unreferenced orphan audio files older than 24 hours.
  const referenced = await listAllReferencedAudioPaths();
  const orphanPaths = await listOrphanBucketObjects({
    bucket: AUDIO_BUCKET_NAME,
    referencedPaths: referenced,
    minAgeMs: AUDIO_ORPHAN_MIN_AGE_HOURS * 60 * 60 * 1000,
  });

  await removeBucketObjects(AUDIO_BUCKET_NAME, orphanPaths);
  serverLogger.info('Retention job finished', {
    deletedSessions: expired.length,
    deletedOrphanObjects: orphanPaths.length,
  });

  return {
    deletedSessions: expired.length,
    deletedOrphanObjects: orphanPaths.length,
  };
}
