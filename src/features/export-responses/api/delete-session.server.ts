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
import { getSupabaseSecretClient } from '@/shared/lib/supabase-server';

async function removeStorageObjects(paths: string[]): Promise<void> {
  if (paths.length === 0) return;
  const supabase = getSupabaseSecretClient();
  const batchSize = 100;
  for (let i = 0; i < paths.length; i += batchSize) {
    const slice = paths.slice(i, i + batchSize);
    const { error } = await supabase.storage.from(AUDIO_BUCKET_NAME).remove(slice);
    if (error) {
      throw new Error(`Storage removal failed: ${error.message}`);
    }
  }
}

export async function deleteSessionAndAudioUseCase(sessionId: string): Promise<void> {
  const paths = await listAudioPathsForSession(sessionId);
  await removeStorageObjects(paths);
  await deleteSessionRow(sessionId);
}

export async function runRetentionCleanupUseCase(): Promise<{
  deletedSessions: number;
  deletedOrphanObjects: number;
}> {
  const expired = await findExpiredSessionsForRetention();
  for (const item of expired) {
    await removeStorageObjects(item.audioPaths);
    await deleteSessionRow(item.sessionId);
  }

  // Sweep unreferenced orphan audio files older than 24 hours.
  const supabase = getSupabaseSecretClient();
  const referenced = await listAllReferencedAudioPaths();
  const orphanPaths: string[] = [];
  const cutoffMs = Date.now() - AUDIO_ORPHAN_MIN_AGE_HOURS * 60 * 60 * 1000;

  const { data: rootEntries } = await supabase.storage.from(AUDIO_BUCKET_NAME).list('', {
    limit: 200,
  });
  for (const interviewFolder of rootEntries ?? []) {
    if (!interviewFolder.name || interviewFolder.id) continue;
    const { data: sessionFolders } = await supabase.storage
      .from(AUDIO_BUCKET_NAME)
      .list(interviewFolder.name, { limit: 500 });

    for (const sessionFolder of sessionFolders ?? []) {
      if (!sessionFolder.name || sessionFolder.id) continue;
      const prefix = `${interviewFolder.name}/${sessionFolder.name}`;
      const { data: files } = await supabase.storage
        .from(AUDIO_BUCKET_NAME)
        .list(prefix, { limit: 200 });

      for (const file of files ?? []) {
        if (!file.name || !file.id) continue;
        const fullPath = `${prefix}/${file.name}`;
        const createdMs = file.created_at ? new Date(file.created_at).getTime() : Date.now();
        if (!referenced.has(fullPath) && createdMs < cutoffMs) {
          orphanPaths.push(fullPath);
        }
      }
    }
  }

  await removeStorageObjects(orphanPaths);
  serverLogger.info('Retention job finished', {
    deletedSessions: expired.length,
    deletedOrphanObjects: orphanPaths.length,
  });

  return {
    deletedSessions: expired.length,
    deletedOrphanObjects: orphanPaths.length,
  };
}
