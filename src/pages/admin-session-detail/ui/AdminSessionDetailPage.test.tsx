import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';

const requireAdminServerMock = vi.fn();
const listSessionAnswersWithAudioUseCaseMock = vi.fn();

vi.mock('next/navigation', () => ({
  notFound: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock('@/features/admin-auth/server', () => ({
  requireAdminServer: () => requireAdminServerMock(),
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
  });

  it('renders session date/time as a pill beside Selesai and renders the Recharts radial KPI card', async () => {
    listSessionAnswersWithAudioUseCaseMock.mockResolvedValue({
      session: {
        id: '11111111-1111-4111-8111-111111111111',
        interviewId: '22222222-2222-4222-8222-222222222222',
        interviewSlug: 'survei-klinik',
        status: 'completed',
        presenceKey: 'sess_1',
        startedAt: new Date('2026-12-07T08:00:00.000Z'),
        selfiePath: null,
        metadata: { respondentName: 'Budi Santoso' },
        definition: { title: 'Survei Klinik', settings: {} },
      },
      totalCount: 20,
      items: [],
      branchSummary: {
        answeredCount: 20,
        branchQuestionCount: 31,
        totalBankQuestions: 31,
        isBranchCompleted: true,
      },
    });

    const ui = await AdminSessionDetailPage({
      params: Promise.resolve({ sessionId: '11111111-1111-4111-8111-111111111111' }),
      searchParams: Promise.resolve({}),
    });
    render(<TooltipProvider>{ui}</TooltipProvider>);

    expect(screen.getByRole('heading', { name: 'Survei Klinik' })).toBeInTheDocument();
    expect(screen.getByText('Selesai')).toBeInTheDocument();
    const datePill = screen.getByText(/7 Des 2026 ·/i);
    expect(datePill.closest('[data-slot="badge"]')).not.toBeNull();
    expect(screen.getByText('Narasumber: Budi Santoso')).toBeInTheDocument();
    expect(screen.getByText('Progres Jawaban')).toBeInTheDocument();
    expect(screen.getByText('20 / 31')).toBeInTheDocument();
    expect(screen.getByText('65%')).toBeInTheDocument();
  });
});
