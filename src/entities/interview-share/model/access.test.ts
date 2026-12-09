import { describe, expect, it } from 'vitest';
import { evaluatePrivateShareAccess, evaluateSessionShareGuard } from './access';

describe('evaluatePrivateShareAccess', () => {
  const now = new Date('2026-12-10T00:00:00.000Z');

  it('grants access only when verified email matches a non-revoked, non-expired share', () => {
    const res = evaluatePrivateShareAccess(
      ['peserta@klinik.id'],
      [
        {
          id: 'share_1',
          email: 'Peserta@Klinik.id',
          status: 'invited',
          expiresAt: new Date('2026-12-11T00:00:00.000Z'),
        },
      ],
      now,
    );

    expect(res.allowed).toBe(true);
    if (res.allowed) {
      expect(res.share.id).toBe('share_1');
    }
  });

  it('denies revoked, expired, and uninvited emails', () => {
    expect(
      evaluatePrivateShareAccess(
        ['peserta@klinik.id'],
        [{ id: 's1', email: 'peserta@klinik.id', status: 'revoked', expiresAt: null }],
        now,
      ),
    ).toEqual({ allowed: false, reason: 'revoked' });

    expect(
      evaluatePrivateShareAccess(
        ['peserta@klinik.id'],
        [
          {
            id: 's2',
            email: 'peserta@klinik.id',
            status: 'accepted',
            expiresAt: new Date('2026-12-09T23:59:59.000Z'),
          },
        ],
        now,
      ),
    ).toEqual({ allowed: false, reason: 'expired' });

    expect(evaluatePrivateShareAccess([], [], now)).toEqual({
      allowed: false,
      reason: 'no_verified_email',
    });
  });
});

describe('evaluateSessionShareGuard', () => {
  const now = new Date('2026-12-10T00:00:00.000Z');
  const activeShare = {
    id: 'share_1',
    email: 'peserta@klinik.id',
    status: 'accepted' as const,
    expiresAt: null,
  };

  it('allows public sessions cleanly and rejects already blocked sessions', () => {
    expect(
      evaluateSessionShareGuard({
        sessionStatus: 'in_progress',
        interviewVisibility: 'public',
        respondentClerkUserId: null,
        interviewShareId: null,
        viewerClerkUserId: null,
        viewerVerifiedEmails: [],
        share: null,
        now,
      }),
    ).toEqual({ action: 'allow' });

    expect(
      evaluateSessionShareGuard({
        sessionStatus: 'blocked',
        interviewVisibility: 'public',
        respondentClerkUserId: null,
        interviewShareId: null,
        viewerClerkUserId: null,
        viewerVerifiedEmails: [],
        share: null,
        now,
      }),
    ).toEqual({
      action: 'deny_forbidden',
      shouldBlockSession: false,
      reason: 'session_blocked',
    });
  });

  it('requires live Clerk identity matching session binding and marks session blocked on revocation or expiration', () => {
    expect(
      evaluateSessionShareGuard({
        sessionStatus: 'in_progress',
        interviewVisibility: 'private',
        respondentClerkUserId: null,
        interviewShareId: null,
        viewerClerkUserId: 'user_1',
        viewerVerifiedEmails: ['peserta@klinik.id'],
        share: activeShare,
        now,
      }),
    ).toEqual({
      action: 'deny_forbidden',
      shouldBlockSession: true,
      reason: 'missing_session_binding',
    });

    expect(
      evaluateSessionShareGuard({
        sessionStatus: 'in_progress',
        interviewVisibility: 'private',
        respondentClerkUserId: 'user_1',
        interviewShareId: 'share_1',
        viewerClerkUserId: null,
        viewerVerifiedEmails: [],
        share: activeShare,
        now,
      }),
    ).toEqual({
      action: 'deny_unauthenticated',
      shouldBlockSession: false,
      reason: 'unauthenticated',
    });

    expect(
      evaluateSessionShareGuard({
        sessionStatus: 'in_progress',
        interviewVisibility: 'private',
        respondentClerkUserId: 'user_1',
        interviewShareId: 'share_1',
        viewerClerkUserId: 'user_1',
        viewerVerifiedEmails: ['peserta@klinik.id'],
        share: { ...activeShare, status: 'revoked' },
        now,
      }),
    ).toEqual({
      action: 'deny_forbidden',
      shouldBlockSession: true,
      reason: 'share_revoked',
    });

    expect(
      evaluateSessionShareGuard({
        sessionStatus: 'in_progress',
        interviewVisibility: 'private',
        respondentClerkUserId: 'user_1',
        interviewShareId: 'share_1',
        viewerClerkUserId: 'user_1',
        viewerVerifiedEmails: ['peserta@klinik.id'],
        share: activeShare,
        now,
      }),
    ).toEqual({ action: 'allow' });
  });
});
