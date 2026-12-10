import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('next/server', () => ({
  after: vi.fn(),
}));

const executeMock = vi.fn();
const quotaSelectWhereMock = vi.fn();
const listActiveSocialLinksMock = vi.fn();
const updateWhereMock = vi.fn().mockResolvedValue(undefined);
const updateSetMock = vi.fn(() => ({ where: updateWhereMock }));

vi.mock('@/entities/social-link/server', () => ({
  listActiveSocialLinks: (...args: unknown[]) => listActiveSocialLinksMock(...args),
}));

vi.mock('@/shared/lib/db', () => ({
  emailOutbox: { id: 'o.id', status: 'o.status', sentAt: 'o.sentAt' },
  interviewShares: { id: 's.id' },
  getDb: () => ({
    select: () => ({
      from: () => ({
        where: quotaSelectWhereMock,
      }),
    }),
    transaction: async (cb: (tx: unknown) => Promise<unknown>) =>
      cb({
        execute: (...args: unknown[]) => executeMock(...args),
        update: () => ({ set: updateSetMock }),
      }),
    update: () => ({ set: updateSetMock }),
  }),
}));

vi.mock('@/shared/lib/env-server', () => ({
  getServerEnv: () => ({
    APP_ORIGIN: 'https://openquestion.my.id',
    SHARE_EMAIL_MODE: 'provider',
    EMAIL_FROM: 'open-question <noreply@openquestion.my.id>',
  }),
}));

vi.mock('@/shared/lib/logger', () => ({
  serverLogger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

const resolvePathBMock = vi.fn();
vi.mock('./clerk-share.server', () => ({
  resolvePathBInvitationLink: (...args: unknown[]) => resolvePathBMock(...args),
}));

import { processPendingOutboxUseCase } from './share-outbox.server';

describe('processPendingOutboxUseCase Resend quota, skip, and retry logic', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listActiveSocialLinksMock.mockResolvedValue([]);
  });

  it('defers deliveries cleanly without querying social links when global 90/day Resend quota is exhausted', async () => {
    executeMock.mockResolvedValueOnce([
      {
        id: 11,
        tenantId: 'org_1',
        interviewShareId: 'share_1',
        dispatchRound: 1,
        attempts: 0,
        email: 'a@klinik.id',
        shareStatus: 'invited',
        expiresAt: null,
        clerkInvitationId: null,
        interviewSlug: 'demo',
        interviewTitle: 'Wawancara Demo',
        interviewStatus: 'published',
        interviewVisibility: 'private',
        organizerName: 'Klinik Sentosa',
      },
    ]);
    quotaSelectWhereMock.mockResolvedValueOnce([{ count: 90 }]);
    const sendMock = vi.fn();

    const summary = await processPendingOutboxUseCase({
      notifier: { send: sendMock },
      sleepFn: async () => undefined,
    });

    expect(summary).toEqual({
      claimed: 1,
      sent: 0,
      failed: 0,
      skipped: 0,
      deferredQuota: 1,
    });
    expect(sendMock).not.toHaveBeenCalled();
    expect(listActiveSocialLinksMock).not.toHaveBeenCalled();
    expect(updateSetMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'failed',
        errorCode: 'daily_quota_reached',
      }),
    );
  });

  it('skips revoked shares, batches workspace social links cleanly, and applies backoff on transient failures', async () => {
    const activeLinks = [
      {
        id: 'soc_1',
        title: 'Instagram',
        subtitle: '@kliniksentosa',
        url: 'https://instagram.com/kliniksentosa',
        platformKey: 'instagram' as const,
        sortOrder: 0,
        isEnabled: true,
        createdAt: '2026-12-01T00:00:00.000Z',
        updatedAt: '2026-12-01T00:00:00.000Z',
      },
    ];
    listActiveSocialLinksMock.mockResolvedValueOnce(activeLinks);

    executeMock.mockResolvedValueOnce([
      {
        id: 1,
        tenantId: 'org_1',
        interviewShareId: 'share_revoked',
        dispatchRound: 1,
        attempts: 0,
        email: 'revoked@klinik.id',
        shareStatus: 'revoked',
        expiresAt: null,
        clerkInvitationId: null,
        interviewSlug: 'demo',
        interviewTitle: 'Wawancara Demo',
        interviewStatus: 'published',
        interviewVisibility: 'private',
        organizerName: 'Klinik Sentosa',
      },
      {
        id: 2,
        tenantId: 'org_1',
        interviewShareId: 'share_ok',
        dispatchRound: 1,
        attempts: 0,
        email: 'baru@klinik.id',
        shareStatus: 'invited',
        expiresAt: null,
        clerkInvitationId: null,
        interviewSlug: 'demo',
        interviewTitle: 'Wawancara Demo',
        interviewStatus: 'published',
        interviewVisibility: 'private',
        organizerName: 'Klinik Sentosa',
      },
      {
        id: 3,
        tenantId: 'org_1',
        interviewShareId: 'share_fail',
        dispatchRound: 1,
        attempts: 1,
        email: 'retry@klinik.id',
        shareStatus: 'invited',
        expiresAt: null,
        clerkInvitationId: null,
        interviewSlug: 'demo',
        interviewTitle: 'Wawancara Demo',
        interviewStatus: 'published',
        interviewVisibility: 'private',
        organizerName: 'Klinik Sentosa',
      },
    ]);
    quotaSelectWhereMock.mockResolvedValueOnce([{ count: 10 }]);
    resolvePathBMock
      .mockResolvedValueOnce({
        hasAccount: false,
        clerkInvitationId: 'inv_1',
        actionUrl: 'https://openquestion.my.id/sign-up?__clerk_ticket=1',
      })
      .mockResolvedValueOnce({
        hasAccount: true,
        clerkInvitationId: null,
        actionUrl: 'https://openquestion.my.id/i/demo',
      });

    const sendMock = vi
      .fn()
      .mockResolvedValueOnce({ ok: true, providerMsgId: 'msg_1' })
      .mockResolvedValueOnce({ ok: false, errorCode: 'resend_429_rate_limit', retryable: true });

    const summary = await processPendingOutboxUseCase({
      notifier: { send: sendMock },
      sleepFn: async () => undefined,
    });

    expect(summary).toEqual({
      claimed: 3,
      sent: 1,
      failed: 1,
      skipped: 1,
      deferredQuota: 0,
    });
    expect(listActiveSocialLinksMock).toHaveBeenCalledTimes(1);
    expect(listActiveSocialLinksMock).toHaveBeenCalledWith('org_1');
    expect(sendMock).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({
        idempotencyKey: 'share:share_ok:round:1',
        kind: 'clerk_invitation',
        appOrigin: 'https://openquestion.my.id',
        interviewTitle: 'Wawancara Demo',
        organizerName: 'Klinik Sentosa',
        socialLinks: activeLinks,
      }),
    );
    expect(updateSetMock).toHaveBeenCalledWith(
      expect.objectContaining({
        attempts: 2,
        errorCode: 'resend_429_rate_limit',
      }),
    );
  });
});
