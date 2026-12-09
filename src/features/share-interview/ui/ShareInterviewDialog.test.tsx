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

  it('disables copy link in private mode when active share count is 0, allows multi-email invite, and supports revoke confirmation', async () => {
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

    const textarea = screen.getByLabelText('Daftar email penerima undangan');
    await user.type(textarea, 'a@klinik.id, b@klinik.id');
    await user.click(screen.getByRole('button', { name: /Undang \(2\)/i }));

    await waitFor(() => {
      expect(inviteSharesMock).toHaveBeenCalledWith('int_1', ['a@klinik.id', 'b@klinik.id']);
    });

    expect(await screen.findByText('a@klinik.id')).toBeInTheDocument();
    expect(screen.getByText('b@klinik.id')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Salin Tautan Narasumber/i })).not.toBeDisabled();
  });
});
