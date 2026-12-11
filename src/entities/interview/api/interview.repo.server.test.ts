import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '@/shared/lib/errors';

vi.mock('server-only', () => ({}));

const eqMock = vi.fn((col: unknown, val: unknown) => ({ op: 'eq', col, val }));
const andMock = vi.fn((...conds: unknown[]) => ({ op: 'and', conds }));
const ilikeMock = vi.fn();
const inArrayMock = vi.fn();
const neMock = vi.fn();
const orMock = vi.fn();
const descMock = vi.fn();

vi.mock('drizzle-orm', () => ({
  and: (...args: unknown[]) => andMock(...args),
  desc: (...args: unknown[]) => descMock(...args),
  eq: (col: unknown, val: unknown) => eqMock(col, val),
  ilike: (...args: unknown[]) => ilikeMock(...args),
  inArray: (...args: unknown[]) => inArrayMock(...args),
  ne: (...args: unknown[]) => neMock(...args),
  or: (...args: unknown[]) => orMock(...args),
  sql: () => Object.assign({}, { as: () => ({}) }),
}));

const boundedLimitSubquery = { __boundedArchived: true };
const boundedTotalMock = vi.fn(async () => [{ total: 100 }]);
const limitMock = vi.fn();
const subqueryRowsMock = vi.fn();
const orderByMock = vi.fn(() => Object.assign(Promise.resolve([]), { limit: limitMock }));
const groupByMock = vi.fn(() => Object.assign(Promise.resolve([]), { orderBy: orderByMock }));
const whereMock = vi.fn(() =>
  Object.assign(Promise.resolve([]), {
    orderBy: orderByMock,
    groupBy: groupByMock,
    limit: limitMock,
    as: () => ({
      id: 'ranked.id',
      interviewId: 'ranked.interviewId',
      status: 'ranked.status',
      startedAt: 'ranked.startedAt',
      respondentName: 'ranked.respondentName',
      hasPhoto: 'ranked.hasPhoto',
      rn: 'ranked.rn',
    }),
  }),
);

const dbMock = {
  select: () => ({
    from: (table: unknown) => {
      if (table && typeof table === 'object' && '__boundedArchived' in table) {
        return boundedTotalMock();
      }
      if (table && typeof table === 'object' && 'rn' in table) {
        return {
          where: () => ({
            orderBy: () => subqueryRowsMock(),
          }),
        };
      }
      return {
        innerJoin: () => ({
          leftJoin: () => ({ where: whereMock }),
          where: whereMock,
        }),
        leftJoin: () => ({ where: whereMock }),
        where: whereMock,
      };
    },
  }),
  transaction: async (cb: (tx: unknown) => Promise<unknown>) => cb(dbMock),
};

vi.mock('@/shared/lib/db', () => ({
  interviews: {
    id: 'interviews.id',
    tenantId: 'interviews.tenantId',
    slug: 'interviews.slug',
    title: 'interviews.title',
    status: 'interviews.status',
    visibility: 'interviews.visibility',
    definition: 'interviews.definition',
    updatedAt: 'interviews.updatedAt',
  },
  workspaces: {
    id: 'workspaces.id',
    name: 'workspaces.name',
    slug: 'workspaces.slug',
    status: 'workspaces.status',
  },
  archiveBatches: {},
  archiveDestinations: {},
  interviewArchiveDestinations: {},
  interviewSessions: {
    id: 'interviewSessions.id',
    interviewId: 'interviewSessions.interviewId',
    status: 'interviewSessions.status',
    startedAt: 'interviewSessions.startedAt',
    metadata: 'interviewSessions.metadata',
    selfiePath: 'interviewSessions.selfiePath',
  },
  interviewShares: {
    status: 'interviewShares.status',
    tenantId: 'interviewShares.tenantId',
    interviewId: 'interviewShares.interviewId',
  },
  getDb: () => dbMock,
}));

import { listPublicPublishedInterviews } from './interview-public.server';
import { listRespondentPreviewsByInterviewIds } from './interview-session-previews.server';
import {
  countArchivedInterviewsForAdmin,
  listInterviewsForAdmin,
  saveInterviewDefinition,
} from './interview.repo.server';

describe('interview.repo.server public visibility, cross-tenant protections & respondent previews', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    limitMock.mockImplementation(() =>
      Object.assign(Promise.resolve([]), { as: () => boundedLimitSubquery }),
    );
    boundedTotalMock.mockResolvedValue([{ total: 100 }]);
    subqueryRowsMock.mockResolvedValue([]);
  });

  it('filters listPublicPublishedInterviews strictly to public visibility', async () => {
    await listPublicPublishedInterviews({});
    expect(eqMock).toHaveBeenCalledWith('interviews.visibility', 'public');
    expect(eqMock).toHaveBeenCalledWith('interviews.status', 'published');
    expect(eqMock).toHaveBeenCalledWith('workspaces.status', 'active');
  });

  it('prevents cross-tenant slug collision hijack when targetInterviewId is omitted', async () => {
    limitMock.mockResolvedValueOnce([
      {
        id: 'existing_int',
        tenantId: 'org_tenant_b',
        slug: 'taken-slug',
      },
    ]);

    const res = await saveInterviewDefinition(
      'org_master',
      'user_master',
      {
        schemaVersion: 1,
        slug: 'taken-slug',
        title: 'Test',
        locale: 'id-ID',
        settings: {
          review: { perAnswerConfirm: true, finalReview: true },
          maxAnswerSeconds: 60,
          retentionDays: 30,
          consent: { version: 'v1', title: 'C', body: 'Body' },
        },
        start: 'q1',
        questions: [
          { id: 'q1', type: 'open', prompt: 'Q?', optional: false, maxAnswerSeconds: 60, next: 'end' },
          { id: 'end', type: 'end', title: 'Selesai', message: 'Thanks' },
        ],
      },
      undefined,
      { allowCrossTenantUpdate: true },
    );

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.VALIDATION_ERROR);
      expect(res.error.status).toBe(409);
    }
  });

  it('excludes archived rows by default when excludeArchived is set and caps respondent previews per interview at 4', async () => {
    await listInterviewsForAdmin('org_a', { excludeArchived: true });
    expect(neMock).toHaveBeenCalledWith('interviews.status', 'archived');

    const count = await countArchivedInterviewsForAdmin('org_a');
    expect(count).toBe(0);
    expect(eqMock).toHaveBeenCalledWith('interviews.status', 'archived');
    expect(eqMock).toHaveBeenCalledWith('interviews.tenantId', 'org_a');

    subqueryRowsMock.mockResolvedValueOnce(
      Array.from({ length: 6 }, (_, i) => ({
        id: `sess_${i + 1}`,
        interviewId: 'iv_1',
        status: 'completed' as const,
        startedAt: new Date(`2026-12-0${Math.min(9, i + 1)}T10:00:00.000Z`),
        respondentName: `Narasumber ${i + 1}`,
        hasPhoto: i % 2 === 0,
      })),
    );
    const previewMap = await listRespondentPreviewsByInterviewIds(['iv_1'], 4);
    expect(previewMap.get('iv_1')).toHaveLength(4);
    expect(previewMap.get('iv_1')?.[0]).toEqual({
      id: 'sess_1',
      respondentName: 'Narasumber 1',
      status: 'completed',
      hasPhoto: true,
      startedAt: '2026-12-01T10:00:00.000Z',
    });

    const boundedCount = await countArchivedInterviewsForAdmin('org_a', { maxCount: 99 });
    expect(limitMock).toHaveBeenCalledWith(100);
    expect(boundedCount).toBe(100);
  });
});
