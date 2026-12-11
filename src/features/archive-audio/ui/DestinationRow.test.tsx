import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/shared/ui/tooltip';
import type { MaskedDestination } from '../model/types';
import { DestinationRow } from './DestinationRow';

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

describe('DestinationRow card minimalism, InfoTooltip limits, and MoreVert Edit action', () => {
  it('replaces inline ZIP size prose with an InfoTooltip trigger and omits static pendingCount footer', async () => {
    const user = userEvent.setup();
    render(
      <TooltipProvider>
        <DestinationRow
          destination={makeDestination({ isEnabled: true })}
          busy={false}
          onEdit={vi.fn()}
          onToggleEnabled={vi.fn()}
          onTest={vi.fn()}
          onBackup={vi.fn()}
          onDelete={vi.fn()}
        />
      </TooltipProvider>,
    );

    expect(screen.queryByRole('button', { name: /Cakupan wawancara/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/file siap backup/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Maks 9\.00 MB/i)).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Informasi batas ukuran Discord Webhook' }),
    );
    expect(await screen.findByText(/Batas ukuran tiap bagian ZIP: 9\.00 MB\./i)).toBeInTheDocument();
  });

  it('triggers onEdit from MoreVert Opsi saluran menu even when credentialHealthy is false', async () => {
    const user = userEvent.setup();
    const onEdit = vi.fn();

    render(
      <TooltipProvider>
        <DestinationRow
          destination={makeDestination({ isEnabled: true, credentialHealthy: false })}
          busy={false}
          onEdit={onEdit}
          onToggleEnabled={vi.fn()}
          onTest={vi.fn()}
          onBackup={vi.fn()}
          onDelete={vi.fn()}
        />
      </TooltipProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Menu saluran Discord Klinik' }));
    const editItem = await screen.findByRole('menuitem', { name: 'Edit saluran' });
    expect(editItem).not.toHaveAttribute('aria-disabled', 'true');

    await user.click(editItem);
    expect(onEdit).toHaveBeenCalledTimes(1);
  });
});
