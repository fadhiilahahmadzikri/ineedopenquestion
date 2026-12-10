import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

    await expect(SharedInterviewsPage()).rejects.toThrow(
      'NEXT_REDIRECT:/sign-in?redirect_url=%2Fshared',
    );
  });

  it('redirects directly to /admin when there are no active invitations', async () => {
    getViewerMock.mockResolvedValueOnce({
      clerkUserId: 'user_empty',
      primaryVerifiedEmail: 'kosong@klinik.id',
      verifiedEmails: ['kosong@klinik.id'],
    });
    listSharedMock.mockResolvedValueOnce([]);

    await expect(SharedInterviewsPage()).rejects.toThrow('NEXT_REDIRECT:/admin');
  });

  it('renders dedicated Linktree-style page with Ke Dashboard and Explore Public Interviews', async () => {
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

    expect(screen.getByRole('heading', { name: 'Undangan Wawancara' })).toBeInTheDocument();
    expect(screen.getByText('Evaluasi Internal Staf')).toBeInTheDocument();
    expect(screen.getByText(/Klinik Sentosa/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Buka Wawancara/i })).toHaveAttribute(
      'href',
      '/i/wawancara-internal',
    );
    expect(screen.getByRole('link', { name: 'Ke Dashboard' })).toHaveAttribute('href', '/admin');
    expect(screen.getByRole('link', { name: 'Jelajahi Wawancara Publik' })).toHaveAttribute(
      'href',
      '/',
    );
    expect(screen.queryByText(/Portal Penyelenggara/i)).not.toBeInTheDocument();
  });

  it('supports searching and paginating large invitation lists', async () => {
    const user = userEvent.setup();
    getViewerMock.mockResolvedValueOnce({
      clerkUserId: 'user_bulk',
      primaryVerifiedEmail: 'peserta@klinik.id',
      verifiedEmails: ['peserta@klinik.id'],
    });
    const many = Array.from({ length: 25 }, (_, idx) => ({
      interviewId: `int_${idx + 1}`,
      slug: `wawancara-${idx + 1}`,
      title: `Wawancara Ke-${idx + 1}`,
      organizerName: idx === 24 ? 'RS Harapan' : 'Klinik Sentosa',
      expiresAt: null,
      invitedAt: '2026-12-10T00:00:00.000Z',
    }));
    listSharedMock.mockResolvedValueOnce(many);

    const ui = await SharedInterviewsPage();
    render(ui);

    expect(screen.getByText('Wawancara Ke-1')).toBeInTheDocument();
    expect(screen.queryByText('Wawancara Ke-25')).not.toBeInTheDocument();

    const searchInput = screen.getByRole('searchbox', { name: 'Cari undangan wawancara' });
    await user.type(searchInput, 'RS Harapan');

    expect(screen.getByText('Wawancara Ke-25')).toBeInTheDocument();
    expect(screen.queryByText('Wawancara Ke-1')).not.toBeInTheDocument();
  });
});
