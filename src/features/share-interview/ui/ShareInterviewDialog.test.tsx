import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const refreshMock = vi.fn();
const getSharingMock = vi.fn();
const updateVisibilityMock = vi.fn();
const inviteSharesMock = vi.fn();
const revokeShareMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock }),
}));

vi.mock('../api/share.client', () => ({
  getInterviewSharingClient: (...args: unknown[]) => getSharingMock(...args),
  updateInterviewVisibilityClient: (...args: unknown[]) => updateVisibilityMock(...args),
  inviteInterviewSharesClient: (...args: unknown[]) => inviteSharesMock(...args),
  revokeInterviewShareClient: (...args: unknown[]) => revokeShareMock(...args),
  bulkRevokeInterviewSharesClient: vi.fn(),
  resendInterviewShareClient: vi.fn(),
}));

import { ShareInterviewDialog } from './ShareInterviewDialog';

describe('ShareInterviewDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('converts space-separated emails into interactive pills, opens confirm AlertDialog on Enter, and omits bloated quota/vendor copy', async () => {
    getSharingMock
      .mockResolvedValueOnce({
        interviewId: 'int_1',
        slug: 'klinik-privat',
        visibility: 'private',
        activeShareCount: 0,
        maxActiveShares: 50,
        dailyResendRemaining: 90,
        items: [],
      })
      .mockResolvedValueOnce({
        interviewId: 'int_1',
        slug: 'klinik-privat',
        visibility: 'private',
        activeShareCount: 2,
        maxActiveShares: 50,
        dailyResendRemaining: 88,
        items: [
          {
            id: 'share_1',
            email: 'a@klinik.id',
            status: 'invited',
            invitedAt: '2026-12-10T00:00:00.000Z',
            acceptedAt: null,
            revokedAt: null,
            lastNotifiedAt: '2026-12-10T00:00:00.000Z',
            expiresAt: '2026-12-24T00:00:00.000Z',
            outboxStatus: 'sent',
            outboxErrorCode: null,
            resendAvailableAt: '2026-12-10T01:00:00.000Z',
          },
          {
            id: 'share_2',
            email: 'b@klinik.id',
            status: 'accepted',
            invitedAt: '2026-12-10T00:00:00.000Z',
            acceptedAt: '2026-12-10T00:05:00.000Z',
            revokedAt: null,
            lastNotifiedAt: '2026-12-10T00:00:00.000Z',
            expiresAt: '2026-12-24T00:00:00.000Z',
            outboxStatus: 'sent',
            outboxErrorCode: null,
            resendAvailableAt: null,
          },
        ],
      });
    inviteSharesMock.mockResolvedValueOnce({
      invited: [
        { id: 'share_1', email: 'a@klinik.id', status: 'invited' },
        { id: 'share_2', email: 'b@klinik.id', status: 'invited' },
      ],
    });

    const user = userEvent.setup();
    render(
      <ShareInterviewDialog
        open
        onOpenChange={vi.fn()}
        interviewId="int_1"
        interviewTitle="Survei Klinik"
        slug="klinik-privat"
        initialVisibility="private"
      />,
    );

    const copyBtn = await screen.findByRole('button', { name: /Salin Tautan Narasumber/i });
    expect(copyBtn).toBeDisabled();

    // Ensure confusing quota badge, vendor name, and repetitive footer nags are absent
    expect(screen.queryByText(/email hari ini/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Clerk/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Undang penerima dulu/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Undangan berlaku 14 hari/i)).not.toBeInTheDocument();

    const input = await screen.findByLabelText(
      'Daftar email penerima undangan',
      {},
      { timeout: 5000 },
    );
    await user.type(input, 'a@klinik.id temp@klinik.id ');

    // Space turned both into interactive pills with remove buttons
    expect(screen.getByRole('button', { name: 'Hapus a@klinik.id' })).toBeInTheDocument();
    const tempRemoveBtn = screen.getByRole('button', { name: 'Hapus temp@klinik.id' });
    await user.click(tempRemoveBtn);
    expect(screen.queryByRole('button', { name: 'Hapus temp@klinik.id' })).not.toBeInTheDocument();

    // Pressing Enter commits remaining text and opens AlertDialog confirmation instead of sending blind
    await user.type(input, 'b@klinik.id{Enter}');
    expect(await screen.findByText('Undang 2 penerima?')).toBeInTheDocument();
    expect(inviteSharesMock).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Kirim Undangan' }));

    await waitFor(() => {
      expect(inviteSharesMock).toHaveBeenCalledWith('int_1', ['a@klinik.id', 'b@klinik.id']);
    });

    expect(await screen.findByText('a@klinik.id')).toBeInTheDocument();
    expect(screen.getByText('b@klinik.id')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Salin Tautan Narasumber/i })).not.toBeDisabled();
    // Composer auto-collapses behind "+ Undang Penerima Baru" when recipients exist
    expect(screen.getByRole('button', { name: /Undang Penerima Baru/i })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByText(/Tunggu 19 mnt/i)).not.toBeInTheDocument();
    // Exactly 1 status badge on accepted row (no stacked "Email terkirim")
    expect(screen.getAllByText('Aktif')).toHaveLength(1);
    expect(screen.getAllByText('Email terkirim')).toHaveLength(1);
  });

  it('keeps single-recipient rows clean without checkboxes or exposed cooldown timers, hides private list in public mode, and prevents duplicate revoke controls', async () => {
    const futureIso = new Date(Date.now() + 19 * 60_000).toISOString();

    const baseOverview = {
      interviewId: 'int_2',
      slug: 'klinik-satu',
      activeShareCount: 1,
      maxActiveShares: 50,
      dailyResendRemaining: 90,
      items: [
        {
          id: 'share_only',
          email: 'blueleather11@gmail.com',
          status: 'accepted' as const,
          invitedAt: '2026-12-10T00:00:00.000Z',
          acceptedAt: '2026-12-10T00:05:00.000Z',
          revokedAt: null,
          lastNotifiedAt: new Date(Date.now() - 41 * 60_000).toISOString(),
          expiresAt: '2026-12-24T00:00:00.000Z',
          outboxStatus: 'sent' as const,
          outboxErrorCode: null,
          resendAvailableAt: futureIso,
        },
      ],
    };

    getSharingMock
      .mockResolvedValueOnce({ ...baseOverview, visibility: 'private' })
      .mockResolvedValueOnce({ ...baseOverview, visibility: 'public' });
    updateVisibilityMock.mockResolvedValueOnce({
      interviewId: 'int_2',
      visibility: 'public',
    });

    const user = userEvent.setup();
    render(
      <ShareInterviewDialog
        open
        onOpenChange={vi.fn()}
        interviewId="int_2"
        interviewTitle="Klinik Satu"
        slug="klinik-satu"
        initialVisibility="private"
      />,
    );

    expect(
      await screen.findByText('blueleather11@gmail.com', {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/1\/50/)).not.toBeInTheDocument();
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pilih' })).not.toBeInTheDocument();
    expect(screen.queryByText(/Tunggu \d+ mnt/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Cabut/i })).not.toBeInTheDocument();

    // Expanding composer renders unboxed input with full-width Invite button
    await user.click(screen.getByRole('button', { name: /Undang Penerima Baru/i }));
    const inviteSubmitBtn = screen.getByRole('button', { name: 'Undang' });
    expect(inviteSubmitBtn).toHaveClass('w-full');
    await user.click(screen.getByRole('button', { name: 'Batal' }));

    // Cooldown info lives quietly inside per-row menu alongside single revoke action
    await user.click(screen.getByRole('button', { name: 'Aksi untuk blueleather11@gmail.com' }));
    const resendMenuItem = await screen.findByRole('menuitem', { name: /Kirim ulang/i });
    expect(resendMenuItem).toHaveAttribute('aria-disabled', 'true');
    expect(resendMenuItem.textContent).toMatch(/tunggu \d+ mnt/i);
    expect(screen.getByRole('menuitem', { name: 'Cabut akses' })).toBeInTheDocument();

    await user.keyboard('{Escape}');

    // Switching to Publik hides the private recipient list completely
    await user.click(screen.getByRole('button', { name: /Publik/i }));
    await waitFor(() => {
      expect(screen.queryByText(/Penerima Aktif/i)).not.toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Salin Tautan Narasumber/i })).not.toBeDisabled();
  });

  it('toggles bulk selection cleanly when >= 2 active recipients exist without showing dual revoke controls', async () => {
    getSharingMock.mockResolvedValue({
      interviewId: 'int_3',
      slug: 'klinik-dua',
      visibility: 'private',
      activeShareCount: 2,
      maxActiveShares: 50,
      dailyResendRemaining: 90,
      items: [
        {
          id: 'share_a',
          email: 'satu@klinik.id',
          status: 'accepted',
          invitedAt: '2026-12-10T00:00:00.000Z',
          acceptedAt: '2026-12-10T00:05:00.000Z',
          revokedAt: null,
          lastNotifiedAt: null,
          expiresAt: '2026-12-24T00:00:00.000Z',
          outboxStatus: 'sent',
          outboxErrorCode: null,
          resendAvailableAt: null,
        },
        {
          id: 'share_b',
          email: 'dua@klinik.id',
          status: 'invited',
          invitedAt: '2026-12-10T00:00:00.000Z',
          acceptedAt: null,
          revokedAt: null,
          lastNotifiedAt: null,
          expiresAt: '2026-12-24T00:00:00.000Z',
          outboxStatus: 'failed',
          outboxErrorCode: 'resend_error',
          resendAvailableAt: null,
        },
      ],
    });

    const user = userEvent.setup();
    render(
      <ShareInterviewDialog
        open
        onOpenChange={vi.fn()}
        interviewId="int_3"
        interviewTitle="Klinik Dua"
        slug="klinik-dua"
        initialVisibility="private"
      />,
    );

    expect(
      await screen.findByText('satu@klinik.id', {}, { timeout: 5000 }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Kirim Ulang/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Pilih' }));
    expect(screen.getByRole('checkbox', { name: 'Pilih satu@klinik.id' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Aksi untuk satu@klinik.id' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('checkbox', { name: 'Pilih satu@klinik.id' }));
    expect(screen.getByRole('button', { name: /Cabut \(1\)/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Batal' }));
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Aksi untuk satu@klinik.id' })).toBeInTheDocument();
  });
});
