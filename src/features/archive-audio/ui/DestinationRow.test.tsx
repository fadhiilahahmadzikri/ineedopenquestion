import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import type { ArchiveOverviewData } from '../api/archive.client';
import type { MaskedDestination } from '../model/types';
import { DestinationRow } from './DestinationRow';

const SAMPLE_INTERVIEWS: ArchiveOverviewData['interviews'] = [
  {
    id: 'int-1',
    slug: 'pasien',
    title: 'Pengalaman Pasien',
    description: null,
    status: 'published',
    questionCount: 5,
    estimatedMinutes: 3,
    sessionCount: 1,
    completedCount: 0,
    activeWebhookCount: 1,
    updatedAt: '2026-12-07T08:00:00.000Z',
  },
  {
    id: 'int-2',
    slug: 'klinik',
    title: 'Website Klinik',
    description: null,
    status: 'published',
    questionCount: 4,
    estimatedMinutes: 2,
    sessionCount: 2,
    completedCount: 1,
    activeWebhookCount: 0,
    updatedAt: '2026-12-07T08:00:00.000Z',
  },
];

function makeDestination(overrides: Partial<MaskedDestination> = {}): MaskedDestination {
  return {
    id: 'dest-1',
    name: 'Discord Klinik',
    platform: 'discord_webhook',
    maskedTarget: 'https://discord.com/api/webhooks/...xyz',
    isEnabled: true,
    createdAt: '2026-12-07T08:00:00.000Z',
    ...overrides,
  };
}

describe('DestinationRow webhook scope Topper and enable-first gating', () => {
  it('hides Cakupan wawancara when channel is disabled or credentialHealthy is false', () => {
    const { rerender } = render(
      <TooltipProvider>
        <DestinationRow
          destination={makeDestination({ isEnabled: false })}
          interviews={SAMPLE_INTERVIEWS}
          interviewLinks={[]}
          busy={false}
          onToggleEnabled={vi.fn()}
          onToggleInterviewLink={vi.fn()}
          onTest={vi.fn()}
          onBackup={vi.fn()}
          onDelete={vi.fn()}
        />
      </TooltipProvider>,
    );

    expect(screen.queryByRole('button', { name: /Cakupan wawancara/i })).not.toBeInTheDocument();

    rerender(
      <TooltipProvider>
        <DestinationRow
          destination={makeDestination({ isEnabled: true, credentialHealthy: false })}
          interviews={SAMPLE_INTERVIEWS}
          interviewLinks={[]}
          busy={false}
          onToggleEnabled={vi.fn()}
          onToggleInterviewLink={vi.fn()}
          onTest={vi.fn()}
          onBackup={vi.fn()}
          onDelete={vi.fn()}
        />
      </TooltipProvider>,
    );

    expect(screen.queryByRole('button', { name: /Cakupan wawancara/i })).not.toBeInTheDocument();
  });

  it('opens Cakupan Wawancara Topper with vertical records and SVG info tooltip instead of inline subtitle', async () => {
    const user = userEvent.setup();
    const onToggleInterviewLink = vi.fn();

    render(
      <TooltipProvider>
        <DestinationRow
          destination={makeDestination({ isEnabled: true })}
          interviews={SAMPLE_INTERVIEWS}
          interviewLinks={[{ interviewId: 'int-1', destinationId: 'dest-1', isActive: true }]}
          busy={false}
          onToggleEnabled={vi.fn()}
          onToggleInterviewLink={onToggleInterviewLink}
          onTest={vi.fn()}
          onBackup={vi.fn()}
          onDelete={vi.fn()}
        />
      </TooltipProvider>,
    );

    const scopeButton = screen.getByRole('button', {
      name: 'Cakupan wawancara: Pengalaman Pasien',
    });
    await user.click(scopeButton);

    expect(await screen.findByRole('heading', { name: 'Cakupan Wawancara' })).toBeInTheDocument();
    expect(
      screen.queryByText(
        'Centang wawancara tertentu, atau kosongkan untuk meng-backup semua wawancara.',
      ),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Informasi cakupan wawancara' }));
    expect(
      await screen.findByText(
        'Centang wawancara tertentu, atau kosongkan untuk meng-backup semua wawancara.',
      ),
    ).toBeInTheDocument();

    const pasienCheckbox = screen.getByRole('checkbox', { name: /Pengalaman Pasien/i });
    const klinikCheckbox = screen.getByRole('checkbox', { name: /Website Klinik/i });
    expect(pasienCheckbox).toHaveAttribute('aria-checked', 'true');
    expect(klinikCheckbox).toHaveAttribute('aria-checked', 'false');

    await user.click(klinikCheckbox);
    expect(onToggleInterviewLink).toHaveBeenCalledWith('int-2', true);

    await user.click(screen.getByRole('button', { name: 'Selesai' }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Cakupan Wawancara' })).not.toBeInTheDocument();
    });
  });
});
