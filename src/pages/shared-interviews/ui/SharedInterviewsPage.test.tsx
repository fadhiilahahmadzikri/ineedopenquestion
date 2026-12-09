import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const redirectMock = vi.fn();
const getViewerMock = vi.fn();
const listSharedMock = vi.fn();

vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    redirectMock(path);
    throw new Error(`NEXT_REDIRECT:${path}`);
  },
}));

vi.mock('@/shared/auth/server', () => ({
  getOptionalVerifiedClerkViewer: () => getViewerMock(),
}));

vi.mock('@/features/share-interview/server', () => ({
  listSharedWithMeInterviewsUseCase: (...args: unknown[]) => listSharedMock(...args),
}));

import { SharedInterviewsPage } from './SharedInterviewsPage';

describe('SharedInterviewsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('redirects signed-out visitors to /sign-in?redirect_url=/shared', async () => {
    getViewerMock.mockResolvedValueOnce(null);

    await expect(SharedInterviewsPage()).rejects.toThrow('NEXT_REDIRECT:/sign-in?redirect_url=%2Fshared');
  });

  it('renders invited private interviews for signed-in users without orgId', async () => {
    getViewerMock.mockResolvedValueOnce({
      clerkUserId: 'user_peserta',
      primaryVerifiedEmail: 'peserta@klinik.id',
      verifiedEmails: ['peserta@klinik.id'],
    });
    listSharedMock.mockResolvedValueOnce([
      {
        interviewId: 'int_priv',
        slug: 'wawancara-internal',
        title: 'Evaluasi Internal Staf',
        organizerName: 'Klinik Sentosa',
        expiresAt: '2026-12-24T00:00:00.000Z',
        invitedAt: '2026-12-10T00:00:00.000Z',
      },
    ]);

    const ui = await SharedInterviewsPage();
    render(ui);

    expect(screen.getByText('Evaluasi Internal Staf')).toBeInTheDocument();
    expect(screen.getByText(/Klinik Sentosa/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Buka Wawancara/i })).toHaveAttribute(
      'href',
      '/i/wawancara-internal',
    );
  });
});
