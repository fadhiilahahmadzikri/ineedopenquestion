import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '@/shared/lib/errors';

vi.mock('server-only', () => ({}));

const getInterviewAccessTargetByIdMock = vi.fn();
const invalidateLiveSessionCacheMock = vi.fn();
const scheduleOutboxDrainMock = vi.fn();
const countRemainingQuotaMock = vi.fn().mockResolvedValue(85);
const revokeClerkInvBestEffortMock = vi.fn().mockResolvedValue(undefined);

const txSelectWhereMock = vi.fn();
const selectWhereLimitMock = vi.fn();
const insertReturningMock = vi.fn();
const insertOnConflictMock = vi.fn(() => ({ returning: insertReturningMock }));
const insertValuesMock = vi.fn((vals: unknown) => {
  void vals;
  return {
    onConflictDoUpdate: insertOnConflictMock,
  };
});
const updateReturningMock = vi.fn();
const updateWhereMock = vi.fn((cond: unknown) => {
  void cond;
  return { returning: updateReturningMock };
});
const updateSetMock = vi.fn(() => ({ where: updateWhereMock }));

vi.mock('@/entities/interview/server', () => ({
  getInterviewAccessTargetById: (...args: unknown[]) => getInterviewAccessTargetByIdMock(...args),
}));

vi.mock('@/entities/session/server', () => ({
  invalidateLiveSessionCache: (...args: unknown[]) => invalidateLiveSessionCacheMock(...args),
}));

vi.mock('@/shared/lib/crypto', () => ({
  hashSessionSecret: (val: string) => `hmac:${val}`,
}));

vi.mock('./clerk-share.server', () => ({
  revokeClerkShareInvitationBestEffort: (...args: unknown[]) =>
    revokeClerkInvBestEffortMock(...args),
}));

vi.mock('./share-outbox.server', () => ({
  countRemainingDailyResendQuota: () => countRemainingQuotaMock(),
  scheduleOutboxDrain: (...args: unknown[]) => scheduleOutboxDrainMock(...args),
}));

vi.mock('@/shared/lib/db', () => ({
  interviews: { id: 'i.id', tenantId: 'i.tenantId' },
  workspaces: { id: 'w.id', status: 'w.status' },
  interviewShares: {
    id: 's.id',
    interviewId: 's.interviewId',
    email: 's.email',
    status: 's.status',
  },
  emailOutbox: { interviewShareId: 'o.shareId', dispatchRound: 'o.round', status: 'o.status' },
  interviewSessions: {
    id: 'sess.id',
    interviewId: 'sess.interviewId',
    interviewShareId: 'sess.shareId',
    status: 'sess.status',
  },
  interviewShareAuditLogs: {
    tenantId: 'a.tenantId',
    actorClerkUserId: 'a.actor',
    action: 'a.action',
    createdAt: 'a.createdAt',
  },
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: () => ({ limit: selectWhereLimitMock }),
      }),
    }),
    transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        select: () => ({
          from: () => ({
            where: txSelectWhereMock,
          }),
        }),
        insert: () => ({ values: insertValuesMock }),
        update: () => ({ set: updateSetMock }),
      }),
  }),
}));

import {
  inviteInterviewSharesUseCase,
  resendInterviewShareUseCase,
  revokeInterviewSharesUseCase,
} from './share-mutations.server';

describe('share-manage server use cases', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns 404 for non-owners or nonexistent interviews to prevent enumeration', async () => {
    getInterviewAccessTargetByIdMock.mockResolvedValueOnce(null);

    const res = await inviteInterviewSharesUseCase({
      tenantScope: 'org_attacker',
      actorUserId: 'user_attacker',
      actorVerifiedEmails: ['attacker@example.com'],
      interviewId: '11111111-1111-4111-8111-111111111111',
      emails: ['victim@example.com'],
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.INTERVIEW_NOT_FOUND);
      expect(res.error.status).toBe(404);
    }
  });

  it('rejects inviting the owner own email and returns uniform responses for invited accounts', async () => {
    getInterviewAccessTargetByIdMock.mockResolvedValue({
      id: 'int_1',
      tenantId: 'org_1',
      slug: 'survey',
      title: 'Survey',
      status: 'published',
      visibility: 'private',
    });

    const selfInvite = await inviteInterviewSharesUseCase({
      tenantScope: 'org_1',
      actorUserId: 'user_owner',
      actorVerifiedEmails: ['owner@klinik.id'],
      interviewId: 'int_1',
      emails: ['OWNER@KLINIK.ID'],
    });
    expect(selfInvite.ok).toBe(false);

    txSelectWhereMock
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ count: 2 }])
      .mockResolvedValueOnce([{ maxRound: 0 }])
      .mockResolvedValueOnce([{ maxRound: 0 }]);
    insertReturningMock
      .mockResolvedValueOnce([{ id: 'share_a', email: 'baru@klinik.id' }])
      .mockResolvedValueOnce([{ id: 'share_b', email: 'lama@klinik.id' }]);

    const res = await inviteInterviewSharesUseCase({
      tenantScope: 'org_1',
      actorUserId: 'user_owner',
      actorVerifiedEmails: ['owner@klinik.id'],
      interviewId: 'int_1',
      emails: ['baru@klinik.id', 'lama@klinik.id'],
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.invited).toEqual([
        { id: 'share_a', email: 'baru@klinik.id', status: 'invited' },
        { id: 'share_b', email: 'lama@klinik.id', status: 'invited' },
      ]);
    }
    expect(scheduleOutboxDrainMock).toHaveBeenCalledWith({
      shareIds: ['share_a', 'share_b'],
    });
  });

  it('enforces 1-hour resend cooldown from DB lastNotifiedAt', async () => {
    getInterviewAccessTargetByIdMock.mockResolvedValueOnce({
      id: 'int_1',
      tenantId: 'org_1',
      slug: 'survey',
      title: 'Survey',
      status: 'published',
      visibility: 'private',
    });
    selectWhereLimitMock.mockResolvedValueOnce([
      {
        id: 'share_a',
        email: 'baru@klinik.id',
        status: 'invited',
        lastNotifiedAt: new Date(Date.now() - 10 * 60 * 1000),
      },
    ]);

    const res = await resendInterviewShareUseCase({
      tenantScope: 'org_1',
      actorUserId: 'user_owner',
      interviewId: 'int_1',
      shareId: 'share_a',
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.RATE_LIMITED);
      expect(res.error.status).toBe(429);
    }
  });

  it('revokes share, blocks active in_progress sessions immediately, and revokes pending Clerk invitation', async () => {
    getInterviewAccessTargetByIdMock.mockResolvedValueOnce({
      id: 'int_1',
      tenantId: 'org_1',
      slug: 'survey',
      title: 'Survey',
      status: 'published',
      visibility: 'private',
    });
    updateReturningMock
      .mockResolvedValueOnce([
        { id: 'share_a', email: 'baru@klinik.id', clerkInvitationId: 'inv_1' },
      ])
      .mockResolvedValueOnce([{ id: 'sess_active' }]);

    const res = await revokeInterviewSharesUseCase({
      tenantScope: 'org_1',
      actorUserId: 'user_owner',
      interviewId: 'int_1',
      shareIds: ['share_a'],
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value).toEqual({ revokedCount: 1, blockedSessionCount: 1 });
    }
    expect(invalidateLiveSessionCacheMock).toHaveBeenCalledWith('sess_active');
    expect(revokeClerkInvBestEffortMock).toHaveBeenCalledWith('inv_1');
  });

  it('rejects resending private invitation when interview visibility is public', async () => {
    getInterviewAccessTargetByIdMock.mockResolvedValueOnce({
      id: 'int_1',
      tenantId: 'org_1',
      slug: 'survey',
      title: 'Survey',
      status: 'published',
      visibility: 'public',
    });
    selectWhereLimitMock.mockResolvedValueOnce([
      {
        id: 'share_a',
        email: 'baru@klinik.id',
        status: 'invited',
        lastNotifiedAt: null,
      },
    ]);

    const res = await resendInterviewShareUseCase({
      tenantScope: 'org_1',
      actorUserId: 'user_owner',
      interviewId: 'int_1',
      shareId: 'share_a',
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.status).toBe(409);
      expect(res.error.message).toContain('Publik');
    }
    expect(insertValuesMock).not.toHaveBeenCalled();
    expect(scheduleOutboxDrainMock).not.toHaveBeenCalled();
  });
});
