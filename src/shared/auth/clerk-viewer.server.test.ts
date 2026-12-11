import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getUserMock } = vi.hoisted(() => ({
  getUserMock: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@clerk/nextjs/server', () => ({
  auth: vi.fn(async () => ({ userId: null })),
  currentUser: vi.fn(async () => null),
  clerkClient: async () => ({
    users: {
      getUser: (...args: unknown[]) => getUserMock(...args),
    },
  }),
}));

import { resolveClerkUserProfileBestEffort } from './clerk-viewer.server';

describe('resolveClerkUserProfileBestEffort', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns null without calling Clerk when clerkUserId is missing or whitespace', async () => {
    expect(await resolveClerkUserProfileBestEffort(null)).toBeNull();
    expect(await resolveClerkUserProfileBestEffort('   ')).toBeNull();
    expect(getUserMock).not.toHaveBeenCalled();
  });

  it('returns imageUrl and resolved fullName when Clerk user has a custom or OAuth image', async () => {
    getUserMock.mockResolvedValue({
      hasImage: true,
      imageUrl: 'https://img.clerk.com/user-1.png',
      fullName: 'Siti Aminah',
      firstName: 'Siti',
      lastName: 'Aminah',
    });

    const profile = await resolveClerkUserProfileBestEffort('user_1');
    expect(getUserMock).toHaveBeenCalledWith('user_1');
    expect(profile).toEqual({
      imageUrl: 'https://img.clerk.com/user-1.png',
      fullName: 'Siti Aminah',
    });
  });

  it('returns imageUrl: null when user has no custom image and falls back cleanly on SDK errors', async () => {
    getUserMock.mockResolvedValueOnce({
      hasImage: false,
      imageUrl: 'https://img.clerk.com/default-placeholder.png',
      fullName: null,
      firstName: 'Budi',
      lastName: 'Santoso',
    });

    expect(await resolveClerkUserProfileBestEffort('user_2')).toEqual({
      imageUrl: null,
      fullName: 'Budi Santoso',
    });

    getUserMock.mockRejectedValueOnce(new Error('Clerk unavailable'));
    expect(await resolveClerkUserProfileBestEffort('user_missing')).toBeNull();
  });
});
