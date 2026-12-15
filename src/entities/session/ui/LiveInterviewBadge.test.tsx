import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';

const useAdminLivePresenceMock = vi.fn();
const fetchLiveInterviewSessionsMock = vi.fn();

vi.mock('./AdminLivePresenceProvider', () => ({
  useAdminLivePresence: () => useAdminLivePresenceMock(),
}));

vi.mock('../api/session-live.client', () => ({
  fetchLiveInterviewSessionsClient: (...args: unknown[]) =>
    fetchLiveInterviewSessionsMock(...args),
}));

import { LiveInterviewBadge } from './LiveInterviewBadge';

function renderBadge(interviewId = 'iv-1') {
  const client = new QueryClient({
    defaultOptions: { queries: { staleTime: 30_000, retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <TooltipProvider>
        <LiveInterviewBadge interviewId={interviewId} />
      </TooltipProvider>
    </QueryClientProvider>,
  );
}

describe('LiveInterviewBadge', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders nothing and skips fetch when zero respondents are active', () => {
    useAdminLivePresenceMock.mockReturnValue({
      liveCountByInterviewId: {},
      liveKeysByInterviewId: {},
    });

    const { container } = renderBadge();
    expect(container).toBeEmptyDOMElement();
    expect(fetchLiveInterviewSessionsMock).not.toHaveBeenCalled();
  });

  it('renders single direct clickable initial avatar without pulsing for a named active respondent', async () => {
    useAdminLivePresenceMock.mockReturnValue({
      liveCountByInterviewId: { 'iv-1': 1 },
      liveKeysByInterviewId: { 'iv-1': ['aaaaaaaaaaaaaaaaaaaaaaaa'] },
    });
    fetchLiveInterviewSessionsMock.mockResolvedValue([
      {
        id: 'sess-1',
        presenceKey: 'aaaaaaaaaaaaaaaaaaaaaaaa',
        respondentName: 'Rizal',
        currentQuestionStage: 'question',
        currentQuestionNumber: 3,
        currentQuestionPrompt: 'Ceritakan pengalaman Anda',
      },
    ]);

    const { container } = renderBadge();
    const link = await screen.findByRole('link', { name: 'Rizal · Pertanyaan 3' });
    expect(link).toHaveAttribute('href', '/admin/sessions/sess-1');
    expect(within(link).getByText('R')).toBeInTheDocument();
    expect(container.querySelector('.animate-pulse')).toBeNull();
  });

  it('renders HatGlasses incognito icon when active respondent is anonymous', async () => {
    useAdminLivePresenceMock.mockReturnValue({
      liveCountByInterviewId: { 'iv-1': 1 },
      liveKeysByInterviewId: { 'iv-1': ['bbbbbbbbbbbbbbbbbbbbbbbb'] },
    });
    fetchLiveInterviewSessionsMock.mockResolvedValue([
      {
        id: 'sess-anon',
        presenceKey: 'bbbbbbbbbbbbbbbbbbbbbbbb',
        respondentName: null,
        currentQuestionStage: 'question',
        currentQuestionNumber: 1,
        currentQuestionPrompt: 'Pertanyaan pertama',
      },
    ]);

    renderBadge();
    const link = await screen.findByRole('link', {
      name: 'Narasumber anonim · Pertanyaan 1',
    });
    expect(link).toHaveAttribute('href', '/admin/sessions/sess-anon');
    expect(link.querySelector('svg')).not.toBeNull();
  });

  it('caps visible overlapping avatars at 5 and opens a popover with all active sessions for 100 active respondents', async () => {
    const keys = Array.from({ length: 100 }, (_, i) =>
      i.toString(16).padStart(24, '0'),
    );
    const items = keys.map((key, i) => ({
      id: `sess-${i + 1}`,
      presenceKey: key,
      respondentName: i % 2 === 0 ? `Rizal ${i + 1}` : null,
      currentQuestionStage: 'question' as const,
      currentQuestionNumber: (i % 5) + 1,
      currentQuestionPrompt: `Prompt ${i + 1}`,
    }));

    useAdminLivePresenceMock.mockReturnValue({
      liveCountByInterviewId: { 'iv-1': 100 },
      liveKeysByInterviewId: { 'iv-1': keys },
    });
    fetchLiveInterviewSessionsMock.mockResolvedValue(items);

    renderBadge();

    await waitFor(() => {
      expect(screen.getAllByRole('link')).toHaveLength(5);
    });

    const overflowButton = screen.getByRole('button', {
      name: 'Lihat 95 narasumber aktif lainnya (100 total)',
    });
    expect(overflowButton).toHaveTextContent('+95');

    fireEvent.click(overflowButton);

    const listTitle = await screen.findByText('Sedang aktif');
    expect(listTitle).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Rizal 99/ })).toHaveAttribute(
      'href',
      '/admin/sessions/sess-99',
    );
  });
});
