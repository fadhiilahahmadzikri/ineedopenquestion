import 'server-only';
import { listAudioPathsForInterview } from '@/entities/answer/server';
import { deleteInterviewGraphTx, getInterviewByIdForAdmin } from '@/entities/interview/server';
import { AUDIO_BUCKET_NAME } from '@/shared/config';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import { getSupabaseSecretClient, removeBucketObjects } from '@/shared/lib/supabase-server';

async function collectInterviewStoragePaths(interviewId: string): Promise<string[]> {
  const paths = new Set(await listAudioPathsForInterview(interviewId));
  const supabase = getSupabaseSecretClient();
  const { data: sessionFolders } = await supabase.storage
    .from(AUDIO_BUCKET_NAME)
    .list(interviewId, { limit: 1000 });

  for (const folder of sessionFolders ?? []) {
    if (!folder.name) continue;
    if (folder.id) {
      paths.add(`${interviewId}/${folder.name}`);
      continue;
    }
    const prefix = `${interviewId}/${folder.name}`;
    const { data: files } = await supabase.storage
      .from(AUDIO_BUCKET_NAME)
      .list(prefix, { limit: 1000 });
    for (const file of files ?? []) {
      if (file.name && file.id) {
        paths.add(`${prefix}/${file.name}`);
      }
    }
  }

  return Array.from(paths);
}

export async function deleteInterviewAndPurgeUseCase(
  interviewId: string,
): Promise<Result<{ deletedAudioCount: number }, AppError>> {
  const existing = await getInterviewByIdForAdmin(interviewId);
  if (!existing) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }

  const audioPaths = await collectInterviewStoragePaths(interviewId);
  await removeBucketObjects(AUDIO_BUCKET_NAME, audioPaths);

  const deleted = await deleteInterviewGraphTx(interviewId);
  if (!deleted) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }

  return ok({ deletedAudioCount: audioPaths.length });
}
