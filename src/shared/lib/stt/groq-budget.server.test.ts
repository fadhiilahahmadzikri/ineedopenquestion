import { PgDialect } from 'drizzle-orm/pg-core';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const mockDbState = {
  pausedUntil: null as Date | null,
  usage: { rpm: 0, ashSeconds: 0, rpd: 0, asdSeconds: 0 },
  insertedLedger: [] as Array<Record<string, unknown>>,
  pausedUpdates: [] as Array<Record<string, unknown>>,
};

vi.mock('@/shared/lib/env-server', () => ({
  getServerEnv: () => ({
    GROQ_STT_MODEL: 'whisper-large-v3',
    GROQ_RPM_LIMIT: 20,
    GROQ_RPD_LIMIT: 2000,
    GROQ_ASH_LIMIT: 7200,
    GROQ_ASD_LIMIT: 28800,
    GROQ_HEADROOM_PCT: 15,
  }),
}));

vi.mock('@/shared/lib/db', () => ({
  groqBudgetState: { id: 'id' },
  groqUsageLedger: { createdAt: 'created_at', billedSeconds: 'billed_seconds' },
  groqTranscriptionCache: { cacheKey: 'cache_key', hitCount: 'hit_count', durationMs: 'duration_ms' },
  getDb: () => ({
    select: () => ({
      from: (table: unknown) => {
        if ((table as { id?: string }).id === 'id') {
          return {
            where: () => ({
              limit: async () =>
                mockDbState.pausedUntil
                  ? [{ id: 1, pausedUntil: mockDbState.pausedUntil, lastReason: 'http_429' }]
                  : [],
            }),
          };
        }
        return {
          where: async () => [mockDbState.usage],
        };
      },
    }),
    insert: (table: unknown) => ({
      values: (vals: Record<string, unknown>) => {
        if ((table as { id?: string }).id === 'id') {
          return {
            onConflictDoUpdate: async () => {
              mockDbState.pausedUpdates.push(vals);
            },
          };
        }
        mockDbState.insertedLedger.push(vals);
        return Promise.resolve();
      },
    }),
  }),
}));

import {
  buildGroqUsageWindowSelect,
  checkGroqAdmission,
  loadGroqLimitsFromEnv,
  recordGroqAttempt,
} from './groq-budget.server';

describe('groq-budget governor (T3 quota admission & 429 persistence)', () => {
  beforeEach(() => {
    mockDbState.pausedUntil = null;
    mockDbState.usage = { rpm: 0, ashSeconds: 0, rpd: 0, asdSeconds: 0 };
    mockDbState.insertedLedger = [];
    mockDbState.pausedUpdates = [];
  });

  it('loads org limits dynamically with 15% headroom', () => {
    const limits = loadGroqLimitsFromEnv();
    expect(limits.rpmEffective).toBe(17);
    expect(limits.ashEffective).toBe(6120);
    expect(limits.asdEffective).toBe(24480);
  });

  it('rejects sends when ASH headroom or pausedUntil is exceeded', async () => {
    mockDbState.usage.ashSeconds = 6050;
    const rejected = await checkGroqAdmission(100);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) {
      expect(rejected.error.status).toBe(429);
      expect(rejected.error.details).toHaveProperty('resumeAt');
    }

    mockDbState.usage.ashSeconds = 0;
    mockDbState.pausedUntil = new Date(Date.now() + 60_000);
    const paused = await checkGroqAdmission(10);
    expect(paused.ok).toBe(false);
  });

  it('enforces 10s conservative billing floor and persists pausedUntil on HTTP 429', async () => {
    await recordGroqAttempt({
      chunkIndex: 0,
      model: 'whisper-large-v3',
      statusCode: 429,
      audioDurationMs: 2500,
      latencyMs: 120,
      retryAfterSec: 45,
      errorCode: 'RATE_LIMITED',
    });

    expect(mockDbState.insertedLedger[0]?.billedSeconds).toBe(10);
    expect(mockDbState.pausedUpdates).toHaveLength(1);
  });

  it('serializes windowed timestamp filter thresholds as ISO strings rather than Date objects', () => {
    const dialect = new PgDialect();
    const { selection } = buildGroqUsageWindowSelect(new Date('2026-12-08T19:41:24.000Z'));

    for (const expr of Object.values(selection)) {
      const compiled = dialect.sqlToQuery(expr);
      for (const param of compiled.params) {
        expect(param instanceof Date).toBe(false);
        expect(typeof param).toBe('string');
      }
    }
  });
});
