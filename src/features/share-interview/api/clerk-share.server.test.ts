import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const getUserListMock = vi.fn();
const createInvitationMock = vi.fn();
const getInvitationListMock = vi.fn();
const revokeInvitationMock = vi.fn();

vi.mock('@clerk/nextjs/server', () => ({
  clerkClient: async () => ({
    users: {
      getUserList: (...args: unknown[]) => getUserListMock(...args),
    },
    invitations: {
      createInvitation: (...args: unknown[]) => createInvitationMock(...args),
      getInvitationList: (...args: unknown[]) => getInvitationListMock(...args),
      revokeInvitation: (...args: unknown[]) => revokeInvitationMock(...args),
    },
  }),
}));

vi.mock('@/shared/lib/env-server', () => ({
  getServerEnv: () => ({ APP_ORIGIN: 'https://openquestion.my.id' }),
}));

import { resolvePathBInvitationLink } from './clerk-share.server';

describe('resolvePathBInvitationLink', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns direct interview URL without creating Clerk invitation when account already exists', async () => {
    getUserListMock.mockResolvedValue({ data: [{ id: 'user_existing' }] });

    const res = await resolvePathBInvitationLink({
      emailNormalized: 'lama@klinik.id',
      slug: 'survey-klinik',
      existingInvitationId: null,
      expiresInDays: 14,
    });

    expect(res).toEqual({
      hasAccount: true,
      clerkInvitationId: null,
      actionUrl: 'https://openquestion.my.id/i/survey-klinik',
    });
    expect(createInvitationMock).not.toHaveBeenCalled();
  });

  it('creates Clerk invitation with notify:false and uses invitation.url for new accounts', async () => {
    getUserListMock.mockResolvedValue({ data: [] });
    createInvitationMock.mockResolvedValue({
      id: 'inv_123',
      url: 'https://accounts.openquestion.my.id/sign-up?__clerk_ticket=xyz',
    });

    const res = await resolvePathBInvitationLink({
      emailNormalized: 'baru@klinik.id',
      slug: 'survey-klinik',
      existingInvitationId: null,
      expiresInDays: 14,
    });

    expect(createInvitationMock).toHaveBeenCalledWith(
      expect.objectContaining({
        emailAddress: 'baru@klinik.id',
        redirectUrl: 'https://openquestion.my.id/i/survey-klinik',
        notify: false,
        expiresInDays: 14,
      }),
    );
    expect(res).toEqual({
      hasAccount: false,
      clerkInvitationId: 'inv_123',
      actionUrl: 'https://accounts.openquestion.my.id/sign-up?__clerk_ticket=xyz',
    });
  });

  it('falls back to /sign-up?redirect_url=/i/<slug> when invitation.url is not exposed', async () => {
    getUserListMock.mockResolvedValue({ data: [] });
    createInvitationMock.mockResolvedValue({ id: 'inv_no_url', url: undefined });

    const res = await resolvePathBInvitationLink({
      emailNormalized: 'fallback@klinik.id',
      slug: 'survey-klinik',
      existingInvitationId: null,
      expiresInDays: 14,
    });

    expect(res).toEqual({
      hasAccount: false,
      clerkInvitationId: 'inv_no_url',
      actionUrl: 'https://openquestion.my.id/sign-up?redirect_url=%2Fi%2Fsurvey-klinik',
    });
  });
});
