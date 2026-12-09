import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { err, ok } from '@/shared/lib/result';

vi.mock('server-only', () => ({}));

const {
  getStorageDriverByIdSpy,
  probeImageBinarySpy,
  listAnswerRefsSpy,
  clearAnswerRefsSpy,
  renameAnswerPathSpy,
  syncAnswerMetaSpy,
  listSelfieRefsSpy,
  clearSelfieRefsSpy,
  renameSelfiePathSpy,
  syncSelfieMetaSpy,
} = vi.hoisted(() => ({
  getStorageDriverByIdSpy: vi.fn(),
  probeImageBinarySpy: vi.fn(),
  listAnswerRefsSpy: vi.fn(),
  clearAnswerRefsSpy: vi.fn(),
  renameAnswerPathSpy: vi.fn(),
  syncAnswerMetaSpy: vi.fn(),
  listSelfieRefsSpy: vi.fn(),
  clearSelfieRefsSpy: vi.fn(),
  renameSelfiePathSpy: vi.fn(),
  syncSelfieMetaSpy: vi.fn(),
}));

vi.mock('@/shared/api/server', () => ({
  getStorageDriverById: (...args: unknown[]) => getStorageDriverByIdSpy(...args),
  probeImageBinary: (...args: unknown[]) => probeImageBinarySpy(...args),
}));

vi.mock('@/entities/answer/server', () => ({
  listProviderAnswerAudioRefs: (...args: unknown[]) => listAnswerRefsSpy(...args),
  clearAnswerAudioReferencesByPaths: (...args: unknown[]) => clearAnswerRefsSpy(...args),
  renameAnswerAudioPathForProvider: (...args: unknown[]) => renameAnswerPathSpy(...args),
  syncAnswerAudioMetadataByPath: (...args: unknown[]) => syncAnswerMetaSpy(...args),
}));

vi.mock('@/entities/session/server', () => ({
  listProviderSessionSelfieRefs: (...args: unknown[]) => listSelfieRefsSpy(...args),
  clearSessionSelfieReferencesByPaths: (...args: unknown[]) => clearSelfieRefsSpy(...args),
  renameSessionSelfiePathForProvider: (...args: unknown[]) => renameSelfiePathSpy(...args),
  syncSessionSelfieMetadataByPath: (...args: unknown[]) => syncSelfieMetaSpy(...args),
}));

import {
  createAdminObjectUploadUseCase,
  listStorageDriverObjectsUseCase,
  purgeStorageDriverObjectsUseCase,
  updateAdminObjectUseCase,
} from './storage-objects.server';

describe('manage-storage-objects server use cases', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listAnswerRefsSpy.mockResolvedValue([]);
    listSelfieRefsSpy.mockResolvedValue([]);
  });

  it('merges audio and image bucket listings with DB references and fails explicitly when unconfigured', async () => {
    getStorageDriverByIdSpy.mockReturnValueOnce(
      err(appError(ERROR_CODES.STORAGE_PROVIDER_UNCONFIGURED, 'R2 belum lengkap.', 503)),
    );

    const unconfigured = await listStorageDriverObjectsUseCase('r2');
    expect(unconfigured.ok).toBe(false);
    if (!unconfigured.ok) {
      expect(unconfigured.error.code).toBe(ERROR_CODES.STORAGE_PROVIDER_UNCONFIGURED);
    }

    const fakeDriver = {
      listObjects: vi.fn(async ({ kind }: { kind: 'audio' | 'image' }) =>
        kind === 'audio'
          ? ok([
              { key: 'iv-1/sess-1/ans-1.webm', sizeBytes: 4096, lastModifiedMs: 1_700_000_000_000 },
              { key: 'admin-manual/orphan.webm', sizeBytes: 1024, lastModifiedMs: 1_700_000_100_000 },
            ])
          : ok([{ key: 'iv-1/sess-1/selfie-1.webp', sizeBytes: 2048, lastModifiedMs: 1_700_000_200_000 }]),
      ),
    };
    getStorageDriverByIdSpy.mockReturnValueOnce(ok(fakeDriver));
    listAnswerRefsSpy.mockResolvedValueOnce([
      {
        answerId: 'ans-1',
        audioPath: 'iv-1/sess-1/ans-1.webm',
        audioMime: 'audio/webm',
        audioArchivedAt: null,
        sessionId: 'sess-1',
        sessionStatus: 'completed',
        interviewId: 'iv-1',
        interviewTitle: 'Survei Klinik',
      },
    ]);
    listSelfieRefsSpy.mockResolvedValueOnce([
      {
        sessionId: 'sess-1',
        sessionStatus: 'completed',
        selfiePath: 'iv-1/sess-1/selfie-1.webp',
        selfieMime: 'image/webp',
        selfieCapturedAt: new Date(1_700_000_200_000),
        interviewId: 'iv-1',
        interviewTitle: 'Survei Klinik',
      },
    ]);

    const listed = await listStorageDriverObjectsUseCase('r2');
    expect(listed.ok).toBe(true);
    if (listed.ok) {
      expect(listed.value.items).toHaveLength(3);
      expect(listed.value.items[0]?.key).toBe('iv-1/sess-1/selfie-1.webp');
      expect(listed.value.items[0]?.dbRef?.entity).toBe('session');
      expect(listed.value.items[1]?.dbRef).toBeNull();
      expect(listed.value.items[2]?.dbRef?.entity).toBe('answer');
    }
  });

  it('prevents overwrite collisions during new upload and rejects unsupported MIME types', async () => {
    const fakeDriver = {
      headObject: vi.fn().mockResolvedValue(ok({ exists: true, contentLength: 100, contentType: 'audio/webm' })),
      createSignedUpload: vi.fn(),
    };
    getStorageDriverByIdSpy.mockReturnValue(ok(fakeDriver));

    const badMime = await createAdminObjectUploadUseCase({
      provider: 'r2',
      kind: 'audio',
      filename: 'virus.exe',
      mime: 'application/x-msdownload',
      sizeBytes: 512,
      overwrite: false,
    });
    expect(badMime.ok).toBe(false);
    if (!badMime.ok) expect(badMime.error.status).toBe(415);

    const collision = await createAdminObjectUploadUseCase({
      provider: 'r2',
      kind: 'audio',
      targetKey: 'admin-manual/sample.webm',
      filename: 'sample.webm',
      mime: 'audio/webm',
      sizeBytes: 512,
      overwrite: false,
    });
    expect(collision.ok).toBe(false);
    if (!collision.ok) expect(collision.error.code).toBe(ERROR_CODES.CONFLICT);
  });

  it('renames object safely by copying, verifying destination, updating DB, then deleting source', async () => {
    const fakeDriver = {
      headObject: vi
        .fn()
        .mockResolvedValueOnce(ok({ exists: true, contentLength: 32, contentType: 'audio/webm' }))
        .mockResolvedValueOnce(ok(null))
        .mockResolvedValueOnce(ok({ exists: true, contentLength: 32, contentType: 'audio/webm' })),
      download: vi.fn().mockResolvedValue(ok(new Uint8Array([1, 2, 3, 4]))),
      putObject: vi.fn().mockResolvedValue(ok(undefined)),
      removeObjects: vi.fn().mockResolvedValue(ok(undefined)),
    };
    getStorageDriverByIdSpy.mockReturnValueOnce(ok(fakeDriver));
    renameAnswerPathSpy.mockResolvedValueOnce(1);

    const renamed = await updateAdminObjectUseCase({
      action: 'rename',
      provider: 'r2',
      kind: 'audio',
      key: 'admin-manual/old.webm',
      newKey: 'admin-manual/new.webm',
    });

    expect(renamed.ok).toBe(true);
    expect(fakeDriver.putObject).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'admin-manual/new.webm' }),
    );
    expect(renameAnswerPathSpy).toHaveBeenCalledWith(
      'r2',
      'admin-manual/old.webm',
      'admin-manual/new.webm',
    );
    expect(fakeDriver.removeObjects).toHaveBeenCalledWith({
      kind: 'audio',
      keys: ['admin-manual/old.webm'],
    });
  });

  it('purges objects across audio and image buckets and clears DB references safely', async () => {
    const fakeDriver = {
      removeObjects: vi.fn().mockResolvedValue(ok(undefined)),
    };
    getStorageDriverByIdSpy.mockReturnValueOnce(ok(fakeDriver));
    clearAnswerRefsSpy.mockResolvedValueOnce(2);
    clearSelfieRefsSpy.mockResolvedValueOnce(1);

    const purged = await purgeStorageDriverObjectsUseCase({
      provider: 'r2',
      items: [
        { kind: 'audio', key: 'a1.webm' },
        { kind: 'audio', key: 'a2.webm' },
        { kind: 'image', key: 's1.webp' },
      ],
    });

    expect(purged.ok).toBe(true);
    if (purged.ok) {
      expect(purged.value.deletedCount).toBe(3);
      expect(purged.value.unlinkedAnswersCount).toBe(2);
      expect(purged.value.unlinkedSessionsCount).toBe(1);
    }
    expect(fakeDriver.removeObjects).toHaveBeenCalledTimes(2);
    expect(clearAnswerRefsSpy).toHaveBeenCalledWith('r2', ['a1.webm', 'a2.webm']);
    expect(clearSelfieRefsSpy).toHaveBeenCalledWith('r2', ['s1.webp']);
  });
});
