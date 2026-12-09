import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '@/shared/lib/errors';

vi.mock('server-only', () => ({}));

const inProgressMapMock = new Map<string, string>();
const listInProgressSpy = vi.fn().mockImplementation(async () => inProgressMapMock);

vi.mock('./session.repo.server', () => ({
  listInProgressSessionPresenceMap: (...args: unknown[]) => listInProgressSpy(...args),
  listInProgressTenantIds: vi.fn().mockResolvedValue([]),
}));

import {
  listLiveProtectedSessionIdsBestEffort,
  resolveProtectedLiveSessionIds,
} from './session-live.server';

describe('resolveProtectedLiveSessionIds', () => {
  beforeEach(() => {
    inProgressMapMock.clear();
    listInProgressSpy.mockClear();
  });

  it('skips WebSocket snapshot completely when no in_progress sessions exist', async () => {
    const fetchKeys = vi.fn();
    const res = await resolveProtectedLiveSessionIds(fetchKeys);

    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value).toEqual([]);
    expect(fetchKeys).not.toHaveBeenCalled();
  });

  it('maps live opaque presenceKeys back to matching in_progress session IDs', async () => {
    inProgressMapMock.set('s-live', 'key-live');
    inProgressMapMock.set('s-closed', 'key-closed');

    const res = await resolveProtectedLiveSessionIds(async () => new Set(['key-live', 'other']));

    expect(res.ok).toBe(true);
    if (res.ok) expect(res.value).toEqual(['s-live']);
  });

  it('fails closed with 503 when Realtime presence check throws while in_progress sessions exist', async () => {
    inProgressMapMock.set('s-live', 'key-live');

    const res = await resolveProtectedLiveSessionIds(async () => {
      throw new Error('socket timeout');
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.INTERNAL_ERROR);
      expect(res.error.status).toBe(503);
      expect(res.error.message).toContain('socket timeout');
    }

    const bestEffort = await listLiveProtectedSessionIdsBestEffort(async () => {
      throw new Error('socket timeout');
    });
    expect(bestEffort).toEqual(['s-live']);
  });
});
