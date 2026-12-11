import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '@/shared/lib/errors';

vi.mock('server-only', () => ({}));

const eqMock = vi.fn((col: unknown, val: unknown) => ({ op: 'eq', col, val }));
const andMock = vi.fn((...conds: unknown[]) => ({ op: 'and', conds }));
const ilikeMock = vi.fn();
const neMock = vi.fn();
const orMock = vi.fn();
const descMock = vi.fn();

vi.mock('drizzle-orm', () => ({
  and: (...args: unknown[]) => andMock(...args),
  desc: (...args: unknown[]) => descMock(...args),
  eq: (col: unknown, val: unknown) => eqMock(col, val),
  ilike: (...args: unknown[]) => ilikeMock(...args),
  ne: (...args: unknown[]) => neMock(...args),
  or: (...args: unknown[]) => orMock(...args),
  sql: () => ({}),
}));

const limitMock = vi.fn();
const orderByMock = vi.fn(() => Object.assign(Promise.resolve([]), { limit: limitMock }));
const groupByMock = vi.fn(() =>
  Object.assign(Promise.resolve([]), { orderBy: orderByMock }),
);
const whereMock = vi.fn(() =>
  Object.assign(Promise.resolve([]), {
    orderBy: orderByMock,
    groupBy: groupByMock,
    limit: limitMock,
  }),
);

const dbMock = {
  select: () => ({
    from: () => ({
      innerJoin: () => ({
        leftJoin: () => ({ where: whereMock }),
        where: whereMock,
      }),
      leftJoin: () => ({ where: whereMock }),
      where: whereMock,
    }),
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
  interviewSessions: {},
  interviewShares: {
    status: 'interviewShares.status',
    tenantId: 'interviewShares.tenantId',
    interviewId: 'interviewShares.interviewId',
  },
  getDb: () => dbMock,
}));

import { listPublicPublishedInterviews } from './interview-public.server';
import {
  countArchivedInterviewsForAdmin,
  listArchivedPreviewInterviewsForAdmin,
  listInterviewsForAdmin,
  saveInterviewDefinition,
} from './interview.repo.server';

describe('interview.repo.server public visibility & cross-tenant protections', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    limitMock.mockResolvedValue([]);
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

  it('excludes archived rows by default when excludeArchived is set and counts archived interviews directly in DB', async () => {
    await listInterviewsForAdmin('org_a', { excludeArchived: true });
    expect(neMock).toHaveBeenCalledWith('interviews.status', 'archived');

    const count = await countArchivedInterviewsForAdmin('org_a');
    expect(count).toBe(0);
    expect(eqMock).toHaveBeenCalledWith('interviews.status', 'archived');
    expect(eqMock).toHaveBeenCalledWith('interviews.tenantId', 'org_a');

    limitMock.mockResolvedValueOnce([
      {
        id: 'iv_arch_1',
        title: 'Arsip Survei Lama',
        sessionCount: 6,
        updatedAt: new Date('2026-12-09T10:00:00.000Z'),
      },
    ]);
    const previews = await listArchivedPreviewInterviewsForAdmin('org_a', 4);
    expect(limitMock).toHaveBeenCalledWith(4);
    expect(previews).toEqual([
      {
        id: 'iv_arch_1',
        title: 'Arsip Survei Lama',
        sessionCount: 6,
        updatedAt: '2026-12-09T10:00:00.000Z',
      },
    ]);
  });
});
