import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const {
  listAuthorizedSpy,
  listAudioSpy,
  listSelfiesSpy,
  removeObjectsSpy,
  deleteRowsSpy,
} = vi.hoisted(() => ({
  listAuthorizedSpy: vi.fn(),
  listAudioSpy: vi.fn(),
  listSelfiesSpy: vi.fn(),
  removeObjectsSpy: vi.fn(),
  deleteRowsSpy: vi.fn(),
}));

vi.mock('@/entities/answer/server', () => ({
  listAllReferencedAudioPaths: vi.fn().mockResolvedValue(new Set()),
  listAudioPathsForSessionIds: (...args: unknown[]) => listAudioSpy(...args),
}));

vi.mock('@/entities/session/server', () => ({
  deleteSessionRow: vi.fn(),
  deleteSessionRows: (...args: unknown[]) => deleteRowsSpy(...args),
  findExpiredSessionsForRetention: vi.fn().mockResolvedValue([]),
  listAllReferencedSelfiePaths: vi.fn().mockResolvedValue(new Set()),
  listAuthorizedSessionIds: (...args: unknown[]) => listAuthorizedSpy(...args),
  listSelfieSourcesForSessionIds: (...args: unknown[]) => listSelfiesSpy(...args),
}));

vi.mock('@/shared/api/server', () => ({
  findOrphanObjectsAcrossProviders: vi.fn().mockResolvedValue([]),
  removeObjectsAcrossProviders: (...args: unknown[]) => removeObjectsSpy(...args),
}));

import {
  deleteSessionAndAudioUseCase,
  deleteSessionsAndAudioUseCase,
} from './delete-session.server';

describe('deleteSessionsAndAudioUseCase', () => {
  it('deletes R2/Supabase audio + selfies first and hard-deletes authorized sessions', async () => {
    const s1 = '11111111-1111-4111-8111-111111111111';
    const s2 = '22222222-2222-4222-8222-222222222222';
    listAuthorizedSpy.mockResolvedValue([s1, s2]);
    listAudioSpy.mockResolvedValue([
      { provider: 'r2', key: 'iv/s1/a1.webm' },
      { provider: 'supabase', key: 'iv/s2/a2.webm' },
    ]);
    listSelfiesSpy.mockResolvedValue([
      {
        sessionId: s1,
        selfiePath: 'iv/s1/selfie.webp',
        selfieStorageProvider: 'r2',
        selfieMime: 'image/webp',
        selfieCapturedAt: new Date(),
      },
    ]);
    removeObjectsSpy.mockResolvedValue({ removed: [], failed: [] });
    deleteRowsSpy.mockResolvedValue([s1, s2]);

    const res = await deleteSessionsAndAudioUseCase([s1, s2, s1], 'org_a');
    expect(res).toEqual({ deletedCount: 2, deletedIds: [s1, s2] });
    expect(listAuthorizedSpy).toHaveBeenCalledWith([s1, s2], 'org_a');
    expect(removeObjectsSpy).toHaveBeenCalledWith([
      { provider: 'r2', kind: 'audio', key: 'iv/s1/a1.webm' },
      { provider: 'supabase', kind: 'audio', key: 'iv/s2/a2.webm' },
      { provider: 'r2', kind: 'image', key: 'iv/s1/selfie.webp' },
    ]);
    expect(deleteRowsSpy).toHaveBeenCalledWith([s1, s2], 'org_a');

    const single = await deleteSessionAndAudioUseCase(s1, undefined);
    expect(single).toBe(true);
  });
});
