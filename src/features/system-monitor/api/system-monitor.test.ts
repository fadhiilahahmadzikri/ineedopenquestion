import { createHmac } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const dbMockState = {
  secret: 'test-backup-secret-hex' as string | undefined,
  dispatchToken: undefined as string | undefined,
  workflowRepo: 'fadhiilahahmadzikri/ineedopenquestion',
  upsertedRows: [] as Array<Record<string, unknown>>,
};

vi.mock('@/shared/lib/env-server', () => ({
  getServerEnv: () => ({
    BACKUP_REPORT_SECRET: dbMockState.secret,
    GITHUB_BACKUP_DISPATCH_TOKEN: dbMockState.dispatchToken,
    GITHUB_BACKUP_WORKFLOW_REPO: dbMockState.workflowRepo,
  }),
}));

vi.mock('@/entities/answer/server', () => ({
  getAudioStorageStats: vi.fn(async () => ({
    storedFileCount: 1,
    storedTotalBytes: 2048,
    unarchivedCompletedCount: 0,
    unarchivedCompletedBytes: 0,
    unarchivedAbandonedCount: 0,
    unarchivedAbandonedBytes: 0,
    unarchivedInProgressCount: 0,
    unarchivedInProgressBytes: 0,
    archivedStillInStorageCount: 0,
    archivedStillInStorageBytes: 0,
    byProvider: {
      r2: { audioFileCount: 1, audioBytes: 2048, selfieFileCount: 0, selfieBytes: 0, totalBytes: 2048 },
      supabase: { audioFileCount: 0, audioBytes: 0, selfieFileCount: 0, selfieBytes: 0, totalBytes: 0 },
    },
  })),
  getSupabaseDatabaseQuotaStats: vi.fn(async () => ({
    databaseBytes: 12_000_000,
    quotaBytes: 500_000_000,
    publicSchemaBytes: 4_000_000,
    systemOverheadBytes: 8_000_000,
    tableSizes: [],
    purgeableBackedUpSessionsCount: 0,
    purgeableBackedUpAnswersCount: 0,
    purgeableBackedUpAudioPathsCount: 0,
    activeLiveSessionsCount: 0,
  })),
}));

vi.mock('@/entities/session/server', () => ({
  listLiveProtectedSessionIdsBestEffort: vi.fn(async () => []),
}));

const groqBudgetMock = {
  configured: true,
  limits: {
    model: 'whisper-large-v3' as const,
    headroomPct: 0.15,
    rpmLimit: 20,
    rpmEffective: 17,
    rpdLimit: 2000,
    rpdEffective: 1700,
    ashLimit: 7200,
    ashEffective: 6120,
    asdLimit: 28800,
    asdEffective: 24480,
  },
  used: { rpm: 1, rpd: 4, ashSeconds: 60, asdSeconds: 180 },
  remaining: { rpm: 16, rpd: 1696, ashSeconds: 6060, asdSeconds: 24300 },
  pausedUntil: null,
  last429At: null,
  lastReason: null,
  cacheStats: { entriesCount: 2, totalHits: 5, savedBilledSeconds: 120 },
  recentAttempts: [],
};

vi.mock('@/shared/lib/stt/index.server', () => ({
  getGroqBudgetOverview: vi.fn(async () => groqBudgetMock),
}));

vi.mock('@/shared/lib/db', () => {
  const dbBackupRunsTable = { runId: 'run_id', finishedAt: 'finished_at' };
  const keepaliveTable = { id: 'id' };
  return {
    dbBackupRuns: dbBackupRunsTable,
    keepalive: keepaliveTable,
    executeKeepalivePing: vi.fn(),
    getDb: () => ({
      select: () => ({
        from: (table: unknown) => {
          if (table === keepaliveTable) {
            return {
              where: () => ({
                limit: async () => [{ lastPingAt: new Date('2026-12-08T12:00:00.000Z'), pingCount: 12 }],
              }),
            };
          }
          return {
            orderBy: () => ({
              limit: async () => [],
            }),
          };
        },
      }),
      insert: () => ({
        values: (vals: Record<string, unknown>) => ({
          onConflictDoUpdate: async () => {
            dbMockState.upsertedRows.push(vals);
          },
        }),
      }),
    }),
  };
});

import { ERROR_CODES } from '@/shared/lib/errors';
import {
  getSystemMonitorOverviewUseCase,
  recordDbBackupReportUseCase,
  triggerDbBackupUseCase,
  verifyBackupReportHmac,
} from './system-monitor.server';

describe('system-monitor backup report verification', () => {
  beforeEach(() => {
    dbMockState.secret = 'test-backup-secret-hex';
    dbMockState.dispatchToken = undefined;
    dbMockState.upsertedRows = [];
    vi.unstubAllGlobals();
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

  it('aggregates storage, database, keepalive, and Groq budget overview in parallel', async () => {
    const overview = await getSystemMonitorOverviewUseCase();
    expect(overview.keepalive?.pingCount).toBe(12);
    expect(overview.groqBudget).toEqual(groqBudgetMock);
    expect(overview.storage.storedFileCount).toBe(1);
    expect(overview.database.databaseBytes).toBe(12_000_000);
  });

  it('rejects manual backup trigger when dispatch token is absent and dispatches workflow when configured', async () => {
    const missingTokenRes = await triggerDbBackupUseCase({ drill: true });
    expect(missingTokenRes.ok).toBe(false);
    if (!missingTokenRes.ok) expect(missingTokenRes.error.status).toBe(503);

    dbMockState.dispatchToken = 'ghp_testtoken';
    const fetchSpy = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchSpy);

    const okRes = await triggerDbBackupUseCase({ drill: true });
    expect(okRes.ok).toBe(true);
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.github.com/repos/fadhiilahahmadzikri/ineedopenquestion/actions/workflows/supabase-db-backup.yml/dispatches',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ ref: 'main', inputs: { drill: 'true' } }),
      }),
    );
  });
});
