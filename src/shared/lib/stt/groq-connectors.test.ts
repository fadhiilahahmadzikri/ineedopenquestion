import { beforeEach, describe, expect, it, vi } from 'vitest';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { err, ok } from '@/shared/lib/result';

vi.mock('server-only', () => ({}));

interface MockConnectorRow {
  id: string;
  tenantId: string;
  provider: 'groq';
  name: string;
  encryptedApiKey: string;
  maskedKey: string;
  isEnabled: boolean;
  priority: number;
  cooldownUntil: Date | null;
  quotaExhaustedUntil: Date | null;
  invalidKeyReason: string | null;
  lastErrorMessage: string | null;
  lastUsedAt: Date | null;
  usageCount: number;
  createdByClerkUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const mockState = {
  connectors: [] as MockConnectorRow[],
  roundRobinEnabled: false,
  rrCursor: 0,
};

vi.mock('@/shared/lib/crypto', () => ({
  encryptArchiveSecret: (plain: string) => `enc:${plain}`,
  decryptArchiveSecret: (enc: string) => enc.replace(/^enc:/, ''),
}));

vi.mock('@/shared/lib/db', () => ({
  sttConnectors: {
    id: 'id',
    tenantId: 'tenant_id',
    isEnabled: 'is_enabled',
    priority: 'priority',
    createdAt: 'created_at',
  },
  tenantSttSettings: {
    tenantId: 'tenant_id',
    rrCursor: 'rr_cursor',
  },
  getDb: () => ({
    select: () => ({
      from: (table: { rrCursor?: string }) => ({
        where: () => {
          if (table.rrCursor) {
            return {
              limit: async () => [
                {
                  tenantId: 'org_test',
                  roundRobinEnabled: mockState.roundRobinEnabled,
                  rrCursor: mockState.rrCursor,
                },
              ],
            };
          }
          return {
            orderBy: async () => mockState.connectors.filter((c) => c.isEnabled),
          };
        },
      }),
    }),
    insert: () => ({
      values: () => ({
        onConflictDoUpdate: () => ({
          returning: async () => {
            mockState.rrCursor += 1;
            return [{ rrCursor: mockState.rrCursor }];
          },
        }),
      }),
    }),
  }),
}));

import {
  deriveConnectorHealth,
  maskGroqApiKey,
  validateGroqApiKeyInput,
} from './groq-connectors.repo.server';
import { executeWithTenantGroqPool, resolveTenantGroqCandidates } from './groq-pool.server';

function seedConnector(
  id: string,
  name: string,
  apiKey: string,
  overrides: Partial<MockConnectorRow> = {},
): MockConnectorRow {
  return {
    id,
    tenantId: 'org_test',
    provider: 'groq',
    name,
    encryptedApiKey: `enc:${apiKey}`,
    maskedKey: maskGroqApiKey(apiKey),
    isEnabled: true,
    priority: 0,
    cooldownUntil: null,
    quotaExhaustedUntil: null,
    invalidKeyReason: null,
    lastErrorMessage: null,
    lastUsedAt: null,
    usageCount: 0,
    createdByClerkUserId: null,
    createdAt: new Date('2026-12-10T00:00:00.000Z'),
    updatedAt: new Date('2026-12-10T00:00:00.000Z'),
    ...overrides,
  };
}

describe('Groq multi-key connector helpers, Round Robin & failover pool', () => {
  beforeEach(() => {
    mockState.connectors = [];
    mockState.roundRobinEnabled = false;
    mockState.rrCursor = 0;
  });

  it('masks API keys without leaking secret middle characters and validates key format', () => {
    expect(maskGroqApiKey('gsk_1234567890abcdef')).toBe('gsk_••••cdef');
    expect(validateGroqApiKeyInput('gsk_short').ok).toBe(false);
    expect(validateGroqApiKeyInput('gsk_has whitespace inside').ok).toBe(false);
    expect(validateGroqApiKeyInput('gsk_validkey123456').ok).toBe(true);
  });

  it('derives accurate connector health states across cooldown, exhaustion, invalid auth, and disabled', () => {
    const now = new Date('2026-12-15T00:00:00.000Z');
    expect(deriveConnectorHealth(seedConnector('1', 'A', 'gsk_aaaaaaaaaaaa'), now)).toBe('ready');
    expect(
      deriveConnectorHealth(
        seedConnector('2', 'B', 'gsk_bbbbbbbbbbbb', { isEnabled: false }),
        now,
      ),
    ).toBe('disabled');
    expect(
      deriveConnectorHealth(
        seedConnector('3', 'C', 'gsk_cccccccccccc', { invalidKeyReason: 'HTTP_401' }),
        now,
      ),
    ).toBe('invalid_key');
    expect(
      deriveConnectorHealth(
        seedConnector('4', 'D', 'gsk_dddddddddddd', {
          quotaExhaustedUntil: new Date('2026-12-15T06:00:00.000Z'),
        }),
        now,
      ),
    ).toBe('quota_exhausted');
    expect(
      deriveConnectorHealth(
        seedConnector('5', 'E', 'gsk_eeeeeeeeeeee', {
          cooldownUntil: new Date('2026-12-15T00:02:00.000Z'),
        }),
        now,
      ),
    ).toBe('cooldown');
  });

  it('preserves strict priority order when Round Robin is off and rotates across healthy keys when enabled', async () => {
    mockState.connectors = [
      seedConnector('c1', 'Primary', 'gsk_primary_111111', { priority: 0 }),
      seedConnector('c2', 'Secondary', 'gsk_second_222222', { priority: 1 }),
    ];

    const sequential = await resolveTenantGroqCandidates('org_test');
    expect(sequential.ok).toBe(true);
    if (sequential.ok) {
      expect(sequential.value.map((x) => x.connectorId)).toEqual(['c1', 'c2']);
    }

    mockState.roundRobinEnabled = true;
    const firstTurn = await resolveTenantGroqCandidates('org_test');
    const secondTurn = await resolveTenantGroqCandidates('org_test');
    expect(firstTurn.ok && firstTurn.value.map((x) => x.connectorId)).toEqual(['c1', 'c2']);
    expect(secondTurn.ok && secondTurn.value.map((x) => x.connectorId)).toEqual(['c2', 'c1']);
  });

  it('fails over immediately to backup key on 429/quota exhaustion without retrying non-key audio errors', async () => {
    mockState.connectors = [
      seedConnector('c1', 'Key 1', 'gsk_key_one_111111', { priority: 0 }),
      seedConnector('c2', 'Key 2', 'gsk_key_two_222222', { priority: 1 }),
    ];

    const seenKeys: string[] = [];
    const failoverRes = await executeWithTenantGroqPool('org_test', async (candidate) => {
      seenKeys.push(candidate.connectorId);
      if (candidate.connectorId === 'c1') {
        return err(
          appError(ERROR_CODES.RATE_LIMITED, 'Rate limit key 1', 429, {
            sttFailureKind: 'rate_limit',
            retryAfterSec: 45,
          }),
        );
      }
      return ok({ text: 'Berhasil dari key 2' });
    });

    expect(failoverRes.ok).toBe(true);
    expect(seenKeys).toEqual(['c1', 'c2']);

    const nonKeyCalls: string[] = [];
    const audioErrRes = await executeWithTenantGroqPool('org_test', async (candidate) => {
      nonKeyCalls.push(candidate.connectorId);
      return err(
        appError(ERROR_CODES.STT_FAILED, 'Audio kosong tanpa ucapan.', 422, {
          sttFailureKind: 'item_error',
        }),
      );
    });
    expect(audioErrRes.ok).toBe(false);
    expect(nonKeyCalls).toEqual(['c1']);
  });
});
