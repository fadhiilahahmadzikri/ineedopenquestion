import 'server-only';
import { listAudioPathsForInterview } from '@/entities/answer/server';
import { deleteInterviewGraphTx, getInterviewByIdForAdmin } from '@/entities/interview/server';
import { listSelfiesForInterview } from '@/entities/session/server';
import { appError, ERROR_CODES, type AppError } from '@/shared/lib/errors';
import { err, ok, type Result } from '@/shared/lib/result';
import {
  listConfiguredStorageDrivers,
  removeObjectsAcrossProviders,
  type StorageObjectRef,
} from '@/shared/api/server';

async function collectInterviewStorageItems(
  interviewId: string,
  tenantId?: string,
): Promise<StorageObjectRef[]> {
  const [audioRefs, selfieRefs] = await Promise.all([
    listAudioPathsForInterview(interviewId, tenantId),
    listSelfiesForInterview(interviewId, tenantId),
  ]);

  const byKey = new Map<string, StorageObjectRef>();
  for (const ref of audioRefs) {
    byKey.set(`${ref.provider}:audio:${ref.key}`, {
      provider: ref.provider,
      kind: 'audio',
      key: ref.key,
    });
  }
  for (const ref of selfieRefs) {
    byKey.set(`${ref.provider}:image:${ref.key}`, {
      provider: ref.provider,
      kind: 'image',
      key: ref.key,
    });
  }

  for (const driver of listConfiguredStorageDrivers()) {
    for (const kind of ['audio', 'image'] as const) {
      const listed = await driver.listObjects({ kind, prefix: `${interviewId}/` });
      if (listed.ok) {
        for (const obj of listed.value) {
          byKey.set(`${driver.id}:${kind}:${obj.key}`, {
            provider: driver.id,
            kind,
            key: obj.key,
          });
        }
      }
    }
  }

  return Array.from(byKey.values());
}

export async function deleteInterviewAndPurgeUseCase(
  tenantId: string | undefined,
  interviewId: string,
): Promise<Result<{ deletedAudioCount: number }, AppError>> {
  const existing = await getInterviewByIdForAdmin(tenantId, interviewId);
  if (!existing) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }

  const items = await collectInterviewStorageItems(interviewId, existing.tenantId);
  if (items.length > 0) {
    const rmRes = await removeObjectsAcrossProviders(items);
    if (rmRes.failed.length > 0) {
      return err(rmRes.failed[0]!.error);
    }
  }

  const deleted = await deleteInterviewGraphTx(tenantId, interviewId);
  if (!deleted) {
    return err(appError(ERROR_CODES.INTERVIEW_NOT_FOUND, 'Wawancara tidak ditemukan.', 404));
  }

  return ok({ deletedAudioCount: items.filter((i) => i.kind === 'audio').length });
}
