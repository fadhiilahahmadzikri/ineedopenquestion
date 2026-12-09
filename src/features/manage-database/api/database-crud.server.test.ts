import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '@/shared/lib/errors';
import { ok } from '@/shared/lib/result';

vi.mock('server-only', () => ({}));

const {
  executeSpy,
  transactionSpy,
  listAudioForInterviewSpy,
  listSelfiesForInterviewSpy,
  removeObjectsAcrossProvidersSpy,
} = vi.hoisted(() => {
  const executeSpy = vi.fn();
  const transactionSpy = vi.fn();
  return {
    executeSpy,
    transactionSpy,
    listAudioForInterviewSpy: vi.fn(),
    listSelfiesForInterviewSpy: vi.fn(),
    removeObjectsAcrossProvidersSpy: vi.fn(),
  };
});

vi.mock('@/shared/lib/db', () => ({
  getDb: () => ({
    execute: (...args: unknown[]) => executeSpy(...args),
    transaction: (...args: unknown[]) => transactionSpy(...args),
  }),
}));

vi.mock('@/entities/answer/server', () => ({
  listAudioPathsForInterview: (...args: unknown[]) => listAudioForInterviewSpy(...args),
  listAudioPathsForAnswerIds: vi.fn().mockResolvedValue([]),
  listAudioPathsForSession: vi.fn().mockResolvedValue([]),
}));

vi.mock('@/entities/session/server', () => ({
  findSessionSelfieRecord: vi.fn().mockResolvedValue(null),
  listSelfiesForInterview: (...args: unknown[]) => listSelfiesForInterviewSpy(...args),
}));

vi.mock('@/shared/api/server', () => ({
  removeObjectsAcrossProviders: (...args: unknown[]) => removeObjectsAcrossProvidersSpy(...args),
}));

import {
  bulkDeleteDatabaseRowsUseCase,
  insertDatabaseRowUseCase,
  listDatabaseTableRowsUseCase,
} from './database-crud.server';
import { mapPostgresErrorToAppError } from './database-metadata.server';

describe('manage-database server safety and CRUD use cases', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects arbitrary or disallowed SQL table names before touching database', async () => {
    const injected = await listDatabaseTableRowsUseCase({
      table: 'answers; drop table users;--',
      page: 1,
      pageSize: 25,
    });
    expect(injected.ok).toBe(false);
    if (!injected.ok) {
      expect(injected.error.status).toBe(400);
      expect(injected.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
    }
    expect(executeSpy).not.toHaveBeenCalled();
  });

  it('blocks writes to read-only _sql_migrations and prevents deleting current admin from app_admins', async () => {
    executeSpy
      .mockResolvedValueOnce([{ total_bytes: 32768, row_estimate: 14 }])
      .mockResolvedValueOnce([
        {
          column_name: 'name',
          data_type: 'text',
          udt_name: 'text',
          is_nullable: 'NO',
          column_default: null,
          is_identity: 'NO',
          is_generated: 'NEVER',
        },
      ])
      .mockResolvedValueOnce([{ column_name: 'name' }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const migrationInsert = await insertDatabaseRowUseCase({
      table: '_sql_migrations',
      values: { name: 'fake' },
    });
    expect(migrationInsert.ok).toBe(false);
    if (!migrationInsert.ok) expect(migrationInsert.error.status).toBe(403);

    executeSpy
      .mockResolvedValueOnce([{ total_bytes: 24576, row_estimate: 1 }])
      .mockResolvedValueOnce([
        {
          column_name: 'user_id',
          data_type: 'uuid',
          udt_name: 'uuid',
          is_nullable: 'NO',
          column_default: null,
          is_identity: 'NO',
          is_generated: 'NEVER',
        },
      ])
      .mockResolvedValueOnce([{ column_name: 'user_id' }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([]);

    const selfLockout = await bulkDeleteDatabaseRowsUseCase({
      table: 'app_admins',
      primaryKeys: [{ user_id: '11111111-1111-4111-8111-111111111111' }],
      deleteRelatedStorage: false,
      adminUserId: '11111111-1111-4111-8111-111111111111',
    });
    expect(selfLockout.ok).toBe(false);
    if (!selfLockout.ok) expect(selfLockout.error.code).toBe(ERROR_CODES.CONFLICT);
  });

  it('cleans up related storage files before bulk deleting interview rows in transaction', async () => {
    executeSpy
      .mockResolvedValueOnce([{ total_bytes: 65536, row_estimate: 1 }])
      .mockResolvedValueOnce([
        {
          column_name: 'id',
          data_type: 'uuid',
          udt_name: 'uuid',
          is_nullable: 'NO',
          column_default: 'gen_random_uuid()',
          is_identity: 'NO',
          is_generated: 'NEVER',
        },
      ])
      .mockResolvedValueOnce([{ column_name: 'id' }])
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ child_table: 'interview_sessions' }]);

    listAudioForInterviewSpy.mockResolvedValueOnce([
      { provider: 'r2', key: 'iv-1/sess-1/ans-1.webm' },
    ]);
    listSelfiesForInterviewSpy.mockResolvedValueOnce([
      { provider: 'r2', key: 'iv-1/sess-1/selfie-1.webp' },
    ]);
    removeObjectsAcrossProvidersSpy.mockResolvedValueOnce({ deletedCount: 2, failed: [] });
    transactionSpy.mockImplementationOnce(async (cb: (tx: { execute: () => Promise<unknown[]> }) => Promise<number>) =>
      cb({ execute: async () => [{ '?column?': 1 }] }),
    );

    const res = await bulkDeleteDatabaseRowsUseCase({
      table: 'interviews',
      primaryKeys: [{ id: '22222222-2222-4222-8222-222222222222' }],
      deleteRelatedStorage: true,
      adminUserId: '11111111-1111-4111-8111-111111111111',
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.deletedCount).toBe(1);
      expect(res.value.deletedStorageFiles).toBe(2);
    }
    expect(removeObjectsAcrossProvidersSpy).toHaveBeenCalledTimes(1);
    expect(ok(res)).toBeTruthy();
  });

  it('maps PostgreSQL constraint codes into explicit client errors', () => {
    const uniqueErr = mapPostgresErrorToAppError(
      { code: '23505', detail: 'Key (slug)=(dup) already exists.' },
      'Fallback',
    );
    expect(uniqueErr.status).toBe(409);
    expect(uniqueErr.code).toBe(ERROR_CODES.CONFLICT);

    const checkErr = mapPostgresErrorToAppError(
      { code: '23514', constraint: 'answers_audio_provider_pair_chk' },
      'Fallback',
    );
    expect(checkErr.status).toBe(422);
    expect(checkErr.code).toBe(ERROR_CODES.VALIDATION_ERROR);
  });
});
