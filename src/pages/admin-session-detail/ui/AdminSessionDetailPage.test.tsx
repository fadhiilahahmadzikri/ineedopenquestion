import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';

const requireAdminServerMock = vi.fn();
const listSessionAnswersWithAudioUseCaseMock = vi.fn();
const resolveClerkUserProfileMock = vi.fn();

vi.mock('next/navigation', () => ({
  notFound: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('@/features/admin-auth/server', () => ({
  requireAdminServer: () => requireAdminServerMock(),
}));

vi.mock('@/shared/auth/server', () => ({
  resolveClerkUserProfileBestEffort: (...args: unknown[]) => resolveClerkUserProfileMock(...args),
}));

vi.mock('@/features/export-responses/server', () => ({
  listSessionAnswersWithAudioUseCase: (...args: unknown[]) =>
    listSessionAnswersWithAudioUseCaseMock(...args),
}));

vi.mock('@/entities/session', () => ({
  LiveSessionStatusBadge: ({ status }: { status: string }) => (
    <span>{status === 'completed' ? 'Selesai' : status}</span>
  ),
}));

vi.mock('@/features/export-responses', async () => {
  const actual = await vi.importActual<typeof import('@/features/export-responses')>(
    '@/features/export-responses',
  );
  return {
    ...actual,
    SessionActionsMenu: () => <button type="button">Aksi Sesi</button>,
  };
});

vi.mock('@/widgets/admin-session-viewer', () => ({
  SessionAnswersBrowser: () => <div data-testid="session-answers-browser" />,
}));

vi.mock('@/widgets/admin-shell', () => ({
  AdminBreadcrumbOverride: () => null,
}));

import { AdminSessionDetailPage } from './AdminSessionDetailPage';

describe('AdminSessionDetailPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    requireAdminServerMock.mockResolvedValue({
      ok: true,
      value: {
        userId: 'usr_1',
        email: 'admin@example.com',
        tenantId: 'org_1',
        tenantName: 'Clinic Alpha',
        isMasterAdmin: false,
      },
    });
    resolveClerkUserProfileMock.mockResolvedValue(null);
  });

  it('keeps header title clean, renders non-sticky Progres Jawaban above sticky Respondent Kernel with Ghost fallback, and omits verbose branch notes', async () => {
    listSessionAnswersWithAudioUseCaseMock.mockResolvedValue({
      session: {
        id: '11111111-1111-4111-8111-111111111111',
        interviewId: '22222222-2222-4222-8222-222222222222',
        interviewSlug: 'survei-klinik',
        respondentClerkUserId: null,
        status: 'completed',
        presenceKey: 'sess_1',
        startedAt: new Date('2026-12-07T08:00:00.000Z'),
        selfiePath: null,
        metadata: { respondentName: 'Budi Santoso' },
        definition: { title: 'Survei Klinik', settings: {} },
      },
      totalCount: 15,
      items: [],
      branchSummary: {
        answeredCount: 15,
        branchQuestionCount: 15,
        totalBankQuestions: 31,
        isBranchCompleted: true,
      },
    });

    const ui = await AdminSessionDetailPage({
      params: Promise.resolve({ sessionId: '11111111-1111-4111-8111-111111111111' }),
      searchParams: Promise.resolve({}),
    });
    const { container } = render(<TooltipProvider>{ui}</TooltipProvider>);

    const heading = screen.getByRole('heading', { name: 'Survei Klinik' });
    expect(heading).toBeInTheDocument();
    const pageRoot = container.querySelector('.mx-auto.flex');
    expect(pageRoot).toHaveClass('lg:h-full', 'lg:min-h-0', 'lg:overflow-hidden');
    const stickyTopHeader = heading.closest('div.sticky.top-0');
    expect(stickyTopHeader).not.toBeNull();
    expect(stickyTopHeader).toHaveClass('shrink-0');
    expect(within(stickyTopHeader as HTMLElement).queryByText('Selesai')).not.toBeInTheDocument();
    expect(within(stickyTopHeader as HTMLElement).queryByText(/7 Des 2026/i)).not.toBeInTheDocument();

    expect(screen.queryByText(/Narasumber:/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Jalur cabang selesai/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/bank 31 soal/i)).not.toBeInTheDocument();

    const rightRail = container.querySelector('aside');
    expect(rightRail).not.toBeNull();

    const kpiTile = within(rightRail as HTMLElement)
      .getByText('Progres Jawaban')
      .closest('[data-slot="kpi-radial-tile"]');
    expect(kpiTile).not.toBeNull();
    expect(kpiTile?.className).not.toContain('sticky');
    expect(screen.getByText('15 / 15')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();

    const stickyKernelWrapper = rightRail?.querySelector(
      '[data-slot="session-respondent-sticky-kernel"]',
    );
    expect(stickyKernelWrapper).not.toBeNull();
    expect(stickyKernelWrapper?.className).toContain('lg:sticky');
    expect(stickyKernelWrapper?.className).toContain('lg:top-14');

    expect(within(stickyKernelWrapper as HTMLElement).getByText('Budi Santoso')).toBeInTheDocument();
    expect(within(stickyKernelWrapper as HTMLElement).getByText('Selesai')).toBeInTheDocument();
    const datePill = within(stickyKernelWrapper as HTMLElement).getByText(/7 Des 2026 ·/i);
    expect(datePill.closest('[data-slot="badge"]')).not.toBeNull();

    const shelter = stickyKernelWrapper?.querySelector('[data-slot="skeuomorphic-shelter"]');
    expect(shelter).not.toBeNull();
    expect(shelter?.querySelector('canvas')).not.toBeNull();
  });

  it('uses Clerk Google profile avatar and name inside the Respondent Kernel when available', async () => {
    resolveClerkUserProfileMock.mockResolvedValue({
      imageUrl: 'https://img.clerk.com/avatar-siti.png',
      fullName: 'Siti Aminah',
    });
    listSessionAnswersWithAudioUseCaseMock.mockResolvedValue({
      session: {
        id: '11111111-1111-4111-8111-111111111111',
        interviewId: '22222222-2222-4222-8222-222222222222',
        interviewSlug: 'survei-privat',
        respondentClerkUserId: 'user_siti_123',
        status: 'in_progress',
        presenceKey: 'sess_2',
        startedAt: new Date('2026-12-08T09:30:00.000Z'),
        selfiePath: null,
        metadata: {},
        definition: { title: 'Survei Privat', settings: {} },
      },
      totalCount: 1,
      items: [],
      branchSummary: {
        answeredCount: 1,
        branchQuestionCount: 4,
        totalBankQuestions: 4,
        isBranchCompleted: false,
      },
    });

    const ui = await AdminSessionDetailPage({
      params: Promise.resolve({ sessionId: '11111111-1111-4111-8111-111111111111' }),
      searchParams: Promise.resolve({}),
    });
    const { container } = render(<TooltipProvider>{ui}</TooltipProvider>);

    expect(resolveClerkUserProfileMock).toHaveBeenCalledWith('user_siti_123');
    const kernel = container.querySelector('[data-slot="session-respondent-kernel"]');
    expect(kernel).not.toBeNull();
    expect(within(kernel as HTMLElement).getByText('Siti Aminah')).toBeInTheDocument();
    const avatarEl = kernel?.querySelector('[data-slot="avatar"]');
    expect(avatarEl).not.toBeNull();
  });
});
