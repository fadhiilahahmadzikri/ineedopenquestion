import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const executeMock = vi.fn();
const selectMock = vi.fn();
const deleteMock = vi.fn();
const txExecuteMock = vi.fn();

vi.mock('@/shared/lib/db', async () => {
  const { sql } = await import('drizzle-orm');
  return {
    answers: {
      sessionId: 'session_id',
      audioPath: 'audio_path',
      audioStorageProvider: 'audio_storage_provider',
      id: 'id',
    },
    interviewSessions: {
      id: 'id',
      selfiePath: 'selfie_path',
      selfieStorageProvider: 'selfie_storage_provider',
    },
    sqlUuidList: (ids: string[]) =>
      sql.join(
        ids.map((id) => sql`${id}::uuid`),
        sql`, `,
      ),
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
  };
});

import {
  deleteBackedUpSessionsTx,
  getSupabaseDatabaseQuotaStats,
  listPurgeableBackedUpSessions,
} from './answer-purge.repo.server';

const dialect = new PgDialect();

describe('answer-purge repository', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('separates publicSchemaBytes from systemOverheadBytes and avoids pg array casts', async () => {
    executeMock
      .mockResolvedValueOnce([{ db_bytes: '12474035' }])
      .mockResolvedValueOnce([{ public_bytes: '581632' }])
      .mockResolvedValueOnce([{ table_name: 'answers', total_bytes: '98304', row_estimate: '10' }])
      .mockResolvedValueOnce([{ session_count: 1, answer_count: 2, audio_path_count: 1 }]);

    const stats = await getSupabaseDatabaseQuotaStats(['11111111-1111-4111-8111-111111111111']);

    const compiled = dialect.sqlToQuery(executeMock.mock.calls[3]![0] as SQL);
    expect(compiled.sql).toContain('not in ($1::uuid)');
    expect(compiled.sql).not.toMatch(/::uuid\[\]|=\s*any\(/i);
    expect(compiled.params).toEqual(['11111111-1111-4111-8111-111111111111']);

    expect(stats.databaseBytes).toBe(12474035);
    expect(stats.publicSchemaBytes).toBe(581632);
    expect(stats.systemOverheadBytes).toBe(12474035 - 581632);
    expect(stats.activeLiveSessionsCount).toBe(1);
    expect(stats.purgeableBackedUpSessionsCount).toBe(1);
    expect(stats.tableSizes[0]).toEqual({ tableName: 'answers', totalBytes: 98304, rowEstimate: 10 });
  });

  it('lists non-live backed-up or empty sessions with parameterized interviewIds and audioPaths', async () => {
    executeMock.mockResolvedValueOnce([
      { session_id: 's1' },
      { session_id: 's-empty' },
    ]);
    selectMock
      .mockReturnValueOnce({
        from: () => ({
          where: async () => [
            { sessionId: 's1', audioPath: 'i1/s1/a1.webm', audioStorageProvider: 'supabase' },
            { sessionId: 's1', audioPath: null, audioStorageProvider: null },
          ],
        }),
      })
      .mockReturnValueOnce({
        from: () => ({
          where: async () => [],
        }),
      });

    const rows = await listPurgeableBackedUpSessions({
      interviewIds: [
        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
        'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      ],
      protectedSessionIds: ['22222222-2222-4222-8222-222222222222'],
    });

    const compiled = dialect.sqlToQuery(executeMock.mock.calls[0]![0] as SQL);
    expect(compiled.sql).toContain('s.id not in ($1::uuid)');
    expect(compiled.sql).toContain('s.interview_id in ($2::uuid, $3::uuid)');
    expect(compiled.sql).not.toMatch(/::uuid\[\]|=\s*any\(/i);

    expect(rows).toEqual([
      {
        sessionId: 's1',
        audioObjects: [{ provider: 'supabase', key: 'i1/s1/a1.webm' }],
        selfieObject: null,
        answerCount: 2,
      },
      { sessionId: 's-empty', audioObjects: [], selfieObject: null, answerCount: 0 },
    ]);
  });

  it('deletes transaction-verified sessions using scalar uuid parameters (never ::uuid[] cast)', async () => {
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

    const compiled = dialect.sqlToQuery(txExecuteMock.mock.calls[0]![0] as SQL);
    expect(compiled.sql).toContain('where s.id in ($1::uuid)');
    expect(compiled.sql).toContain('and s.id not in ($2::uuid)');
    expect(compiled.sql).not.toMatch(/::uuid\[\]|=\s*any\(/i);
    expect(compiled.params).toEqual([
      '33333333-3333-4333-8333-333333333333',
      '44444444-4444-4444-8444-444444444444',
    ]);
    expect(deleted).toEqual({ deletedSessions: 1, deletedAnswers: 2 });
  });
});
