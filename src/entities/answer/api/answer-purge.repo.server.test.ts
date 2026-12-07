import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const executeMock = vi.fn();
const selectMock = vi.fn();
const deleteMock = vi.fn();
const txExecuteMock = vi.fn();

vi.mock('@/shared/lib/db', () => ({
  answers: { sessionId: 'session_id', audioPath: 'audio_path', id: 'id' },
  interviewSessions: { id: 'id' },
  getDb: () => ({
    execute: (...args: unknown[]) => executeMock(...args),
    select: (...args: unknown[]) => selectMock(...args),
    transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        execute: (...args: unknown[]) => txExecuteMock(...args),
        select: () => ({
          from: () => ({
            where: async () => [{ count: 2 }],
          }),
        }),
        delete: (...args: unknown[]) => deleteMock(...args),
      }),
  }),
}));

import {
  deleteBackedUpSessionsTx,
  getSupabaseDatabaseQuotaStats,
  listPurgeableBackedUpSessions,
} from './answer-purge.repo.server';

describe('answer-purge repository', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('separates publicSchemaBytes from systemOverheadBytes and reports protected live count', async () => {
    executeMock
      .mockResolvedValueOnce([{ db_bytes: '12474035' }])
      .mockResolvedValueOnce([{ public_bytes: '581632' }])
      .mockResolvedValueOnce([{ table_name: 'answers', total_bytes: '98304', row_estimate: '10' }])
      .mockResolvedValueOnce([{ session_count: 1, answer_count: 2, audio_path_count: 1 }]);

    const stats = await getSupabaseDatabaseQuotaStats(['11111111-1111-4111-8111-111111111111']);

    expect(stats.databaseBytes).toBe(12474035);
    expect(stats.publicSchemaBytes).toBe(581632);
    expect(stats.systemOverheadBytes).toBe(12474035 - 581632);
    expect(stats.activeLiveSessionsCount).toBe(1);
    expect(stats.purgeableBackedUpSessionsCount).toBe(1);
    expect(stats.tableSizes[0]).toEqual({ tableName: 'answers', totalBytes: 98304, rowEstimate: 10 });
  });

  it('lists non-live backed-up or empty sessions and attaches audioPaths', async () => {
    executeMock.mockResolvedValueOnce([
      { session_id: 's1' },
      { session_id: 's-empty' },
    ]);
    selectMock.mockReturnValueOnce({
      from: () => ({
        where: async () => [
          { sessionId: 's1', audioPath: 'i1/s1/a1.webm' },
          { sessionId: 's1', audioPath: null },
        ],
      }),
    });

    const rows = await listPurgeableBackedUpSessions({
      protectedSessionIds: ['22222222-2222-4222-8222-222222222222'],
    });

    expect(rows).toEqual([
      { sessionId: 's1', audioPaths: ['i1/s1/a1.webm'], answerCount: 2 },
      { sessionId: 's-empty', audioPaths: [], answerCount: 0 },
    ]);
  });

  it('deletes only transaction-verified sessions while respecting protectedSessionIds', async () => {
    txExecuteMock.mockResolvedValueOnce([{ session_id: '33333333-3333-4333-8333-333333333333' }]);
    deleteMock.mockReturnValueOnce({
      where: () => ({
        returning: async () => [{ id: '33333333-3333-4333-8333-333333333333' }],
      }),
    });

    const deleted = await deleteBackedUpSessionsTx(
      ['33333333-3333-4333-8333-333333333333'],
      ['44444444-4444-4444-8444-444444444444'],
    );

    expect(deleted).toEqual({ deletedSessions: 1, deletedAnswers: 2 });
  });
});
