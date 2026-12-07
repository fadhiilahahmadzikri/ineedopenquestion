import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { AddDestinationDialog } from './AddDestinationDialog';

describe('AddDestinationDialog', () => {
  it('progressively moves from platform choice to staggered Telegram setup', async () => {
    const user = userEvent.setup();
    render(
      <AddDestinationDialog
        open={true}
        onOpenChange={vi.fn()}
        onCreated={vi.fn(async () => {})}
      />,
    );

    expect(screen.getByText('Pilih Saluran Webhook')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Bot Telegram/i }));
    expect(screen.getByText('Hubungkan Bot Telegram')).toBeInTheDocument();
    expect(screen.getByLabelText(/Label di Aplikasi/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Token Bot/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/Alamat Webhook Discord/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/ID Chat \/ Grup Tujuan/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Isi ID secara manual' }));
    expect(screen.getByLabelText(/ID Chat \/ Grup Tujuan/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Ganti Platform/i }));
    expect(screen.getByText('Pilih Saluran Webhook')).toBeInTheDocument();
  });
});
