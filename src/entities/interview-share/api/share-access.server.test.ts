import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '@/shared/lib/errors';

vi.mock('server-only', () => ({}));

const getViewerMock = vi.fn();
const invalidateCacheMock = vi.fn();

const selectLimitMock = vi.fn();
const selectWhereMock = vi.fn(() => {
  const result = selectLimitMock() as Promise<unknown[]>;
  return Object.assign(result, {
    limit: () => result,
  });
});
const selectInnerJoinMock = vi.fn(() => ({
  innerJoin: () => ({ where: () => ({ limit: selectLimitMock }) }),
  where: selectWhereMock,
}));
const selectFromMock = vi.fn(() => ({
  innerJoin: selectInnerJoinMock,
  where: selectWhereMock,
}));

const updateReturningMock = vi.fn();
const updateWhereMock = vi.fn(() => ({ returning: updateReturningMock }));
const updateSetMock = vi.fn(() => ({ where: updateWhereMock }));
const insertValuesMock = vi.fn().mockResolvedValue(undefined);

vi.mock('@/shared/auth/server', () => ({
  getOptionalVerifiedClerkViewer: () => getViewerMock(),
}));

vi.mock('@/entities/session/@x/interview-share', () => ({
  invalidateLiveSessionCache: (...args: unknown[]) => invalidateCacheMock(...args),
}));

vi.mock('@/shared/lib/crypto', () => ({
  hashSessionSecret: (val: string) => `hmac:${val}`,
}));

vi.mock('@/shared/lib/db', () => ({
  interviews: { id: 'i.id', visibility: 'i.visibility', slug: 'i.slug', status: 'i.status', tenantId: 'i.tenantId' },
  workspaces: { id: 'w.id', status: 'w.status' },
  interviewShares: {
    id: 's.id',
    interviewId: 's.interviewId',
    email: 's.email',
    status: 's.status',
    expiresAt: 's.expiresAt',
  },
  interviewSessions: { id: 'sess.id', status: 'sess.status' },
  interviewShareAuditLogs: { id: 'audit.id' },
  getDb: () => ({
    select: () => ({ from: selectFromMock }),
    update: () => ({ set: updateSetMock }),
    insert: () => ({ values: insertValuesMock }),
  }),
}));

import {
  resolveRespondentInterviewAccess,
  verifyPrivateSessionAccessOrBlock,
} from './share-access.server';

const validDefinition = {
  schemaVersion: 1,
  slug: 'rahasia',
  title: 'Wawancara Privat',
  locale: 'id-ID',
  settings: {
    review: { perAnswerConfirm: true, finalReview: true },
    maxAnswerSeconds: 60,
    retentionDays: 30,
    consent: { version: 'v1', title: 'Consent', body: 'Isi persetujuan' },
  },
  start: 'q1',
  questions: [
    { id: 'q1', type: 'open', prompt: 'Pertanyaan 1?', optional: false, maxAnswerSeconds: 60, next: 'end' },
    { id: 'end', type: 'end', title: 'Selesai', message: 'Terima kasih' },
  ],
};

describe('resolveRespondentInterviewAccess & verifyPrivateSessionAccessOrBlock', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns identical auth_required for nonexistent and private slugs when signed out', async () => {
    getViewerMock.mockResolvedValue(null);

    selectLimitMock.mockResolvedValueOnce([]);
    const missingRes = await resolveRespondentInterviewAccess('tidak-ada');

    selectLimitMock.mockResolvedValueOnce([
      {
        interviewId: 'int_1',
        tenantId: 'org_1',
        slug: 'rahasia',
        title: 'Wawancara Privat',
        visibility: 'private',
        definition: validDefinition,
      },
    ]);
    const privateRes = await resolveRespondentInterviewAccess('rahasia');

    expect(missingRes).toEqual({ status: 'auth_required' });
    expect(privateRes).toEqual({ status: 'auth_required' });
  });

  it('returns identical denied for nonexistent and unauthorized private slugs when signed in', async () => {
    getViewerMock.mockResolvedValue({
      clerkUserId: 'user_1',
      primaryVerifiedEmail: 'outsider@example.com',
      verifiedEmails: ['outsider@example.com'],
    });

    selectLimitMock.mockResolvedValueOnce([]);
    const missingRes = await resolveRespondentInterviewAccess('tidak-ada');

    selectLimitMock.mockResolvedValueOnce([
      {
        interviewId: 'int_1',
        tenantId: 'org_1',
        slug: 'rahasia',
        title: 'Wawancara Privat',
        visibility: 'private',
        definition: validDefinition,
      },
    ]);
    selectLimitMock.mockResolvedValueOnce([]);
    const deniedRes = await resolveRespondentInterviewAccess('rahasia');

    expect(missingRes).toEqual({ status: 'denied' });
    expect(deniedRes).toEqual({ status: 'denied' });
  });

  it('accepts invited private shares on entry and logs audit event', async () => {
    getViewerMock.mockResolvedValue({
      clerkUserId: 'user_1',
      primaryVerifiedEmail: 'invited@example.com',
      verifiedEmails: ['invited@example.com'],
    });
    selectLimitMock
      .mockResolvedValueOnce([
        {
          interviewId: 'int_1',
          tenantId: 'org_1',
          slug: 'rahasia',
          title: 'Wawancara Privat',
          visibility: 'private',
          definition: validDefinition,
        },
      ])
      .mockResolvedValueOnce([
        {
          id: 'share_1',
          email: 'invited@example.com',
          status: 'invited',
          expiresAt: null,
        },
      ]);
    updateReturningMock.mockResolvedValueOnce([{ id: 'share_1' }]);

    const res = await resolveRespondentInterviewAccess('rahasia', { acceptInvite: true });
    expect(res.status).toBe('private_allowed');
    if (res.status === 'private_allowed') {
      expect(res.share.status).toBe('accepted');
    }
    expect(insertValuesMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'accepted',
        emailHmac: 'hmac:invited@example.com',
      }),
    );
  });

  it('blocks in_progress private session immediately when share is revoked mid-session', async () => {
    getViewerMock.mockResolvedValue({
      clerkUserId: 'user_1',
      primaryVerifiedEmail: 'invited@example.com',
      verifiedEmails: ['invited@example.com'],
    });
    selectLimitMock.mockResolvedValueOnce([
      {
        id: 'share_1',
        email: 'invited@example.com',
        status: 'revoked',
        expiresAt: null,
      },
    ]);
    updateReturningMock.mockResolvedValueOnce([{ id: 'sess_1' }]);

    const res = await verifyPrivateSessionAccessOrBlock({
      id: 'sess_1',
      tenantId: 'org_1',
      interviewId: 'int_1',
      status: 'in_progress',
      interviewVisibility: 'private',
      respondentClerkUserId: 'user_1',
      interviewShareId: 'share_1',
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe(ERROR_CODES.FORBIDDEN);
      expect(res.error.status).toBe(403);
    }
    expect(updateSetMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'blocked',
      }),
    );
    expect(invalidateCacheMock).toHaveBeenCalledWith('sess_1');
    expect(insertValuesMock).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'session_blocked',
      }),
    );
  });
});
