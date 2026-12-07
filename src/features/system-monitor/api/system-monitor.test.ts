import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const dbMockState = {
  secret: 'test-backup-secret-hex' as string | undefined,
  upsertedRows: [] as Array<Record<string, unknown>>,
};

vi.mock('@/shared/lib/env-server', () => ({
  getServerEnv: () => ({
    BACKUP_REPORT_SECRET: dbMockState.secret,
  }),
}));

vi.mock('@/entities/answer/server', () => ({
  getAudioStorageStats: vi.fn(),
  getSupabaseDatabaseQuotaStats: vi.fn(),
}));

vi.mock('@/shared/lib/db', () => ({
  dbBackupRuns: { runId: 'run_id', finishedAt: 'finished_at' },
  keepalive: { id: 'id' },
  executeKeepalivePing: vi.fn(),
  getDb: () => ({
    insert: () => ({
      values: (vals: Record<string, unknown>) => ({
        onConflictDoUpdate: async () => {
          dbMockState.upsertedRows.push(vals);
        },
      }),
    }),
  }),
}));

import { ERROR_CODES } from '@/shared/lib/errors';
import { recordDbBackupReportUseCase, verifyBackupReportHmac } from './system-monitor.server';

describe('system-monitor backup report verification', () => {
  beforeEach(() => {
    dbMockState.secret = 'test-backup-secret-hex';
    dbMockState.upsertedRows = [];
  });

  it('validates HMAC-SHA256 timestamped signatures and rejects tampered/expired payloads', () => {
    const nowSec = Math.floor(Date.now() / 1000);
    const body = JSON.stringify({ status: 'success', runId: '12345' });
    const sig = createHmac('sha256', 'secret-key')
      .update(`${nowSec}.${body}`)
      .digest('hex');

    expect(
      verifyBackupReportHmac({
        timestampHeader: String(nowSec),
        signatureHeader: sig,
        rawBody: body,
        secret: 'secret-key',
        nowEpochSeconds: nowSec,
      }),
    ).toBe(true);

    expect(
      verifyBackupReportHmac({
        timestampHeader: String(nowSec - 400),
        signatureHeader: sig,
        rawBody: body,
        secret: 'secret-key',
        nowEpochSeconds: nowSec,
      }),
    ).toBe(false);

    expect(
      verifyBackupReportHmac({
        timestampHeader: String(nowSec),
        signatureHeader: sig,
        rawBody: '{"tampered":true}',
        secret: 'secret-key',
        nowEpochSeconds: nowSec,
      }),
    ).toBe(false);
  });

  it('records valid signed GitHub Actions report into dbBackupRuns and rejects unauthorized calls', async () => {
    const payload = JSON.stringify({
      runId: 'gh-run-9001',
      status: 'success',
      stage: 'done',
      fileName: 'supabase-20261207T191700Z.zip.age',
      sha256: 'abc123',
      dbSizeBytes: 12_408_499,
      dumpBytes: 250_000,
      encryptedBytes: 120_000,
      drill: { passed: true },
      runUrl: 'https://github.com/org/repo/actions/runs/9001',
      startedAt: '2026-12-07T19:17:00.000Z',
      finishedAt: '2026-12-07T19:18:10.000Z',
      durationSeconds: 70,
    });
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = createHmac('sha256', dbMockState.secret!)
      .update(`${ts}.${payload}`)
      .digest('hex');

    const badRes = await recordDbBackupReportUseCase({
      timestampHeader: ts,
      signatureHeader: '0'.repeat(64),
      rawBody: payload,
    });
    expect(badRes.ok).toBe(false);
    if (!badRes.ok) expect(badRes.error.code).toBe(ERROR_CODES.UNAUTHORIZED);

    const okRes = await recordDbBackupReportUseCase({
      timestampHeader: ts,
      signatureHeader: sig,
      rawBody: payload,
    });
    expect(okRes.ok).toBe(true);
    expect(dbMockState.upsertedRows).toHaveLength(1);
    expect(dbMockState.upsertedRows[0]).toMatchObject({
      runId: 'gh-run-9001',
      status: 'success',
      drillPassed: true,
    });
  });
});
