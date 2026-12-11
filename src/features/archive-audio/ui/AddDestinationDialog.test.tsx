import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { ArchiveOverviewData } from '../api/archive.client';
import { AddDestinationDialog } from './AddDestinationDialog';

const SAMPLE_INTERVIEWS: ArchiveOverviewData['interviews'] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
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
    id: '22222222-2222-4222-8222-222222222222',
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

  it('validates fields on blur under each input and requires AlertDialog confirm before submit', async () => {
    const user = userEvent.setup();
    render(
      <AddDestinationDialog
        open={true}
        onOpenChange={vi.fn()}
        onCreated={vi.fn(async () => {})}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Discord Webhook/i }));
    const nameInput = screen.getByLabelText(/Label di Aplikasi/i);
    const urlInput = screen.getByLabelText(/Alamat Webhook Discord/i);

    fireEvent.blur(urlInput);
    expect(await screen.findByText('Alamat webhook Discord wajib diisi.')).toBeInTheDocument();
    expect(urlInput).toHaveAttribute('aria-invalid', 'true');

    fireEvent.change(urlInput, {
      target: { value: 'https://discord.com/api/webhooks/123456789/abcdef' },
    });
    expect(screen.queryByText('Alamat webhook Discord wajib diisi.')).not.toBeInTheDocument();

    await user.type(nameInput, 'Discord Riset');
    await user.click(screen.getByRole('button', { name: 'Simpan Saluran' }));

    expect(await screen.findByText('Simpan saluran baru?')).toBeInTheDocument();
  });

  it('opens Edit mode prefilled with metadata and Cakupan wawancara checkboxes, allowing secret fields to stay blank', async () => {
    const user = userEvent.setup();
    render(
      <AddDestinationDialog
        open={true}
        editingDestination={{
          id: 'dest-tg-1',
          name: 'Telegram Klinik',
          platform: 'telegram_bot',
          maskedTarget: 'Chat -100123 · Topik 77',
          isEnabled: true,
          meta: { chatId: '-100123', threadId: 77 },
          createdAt: '2026-12-07T08:00:00.000Z',
        }}
        interviews={SAMPLE_INTERVIEWS}
        initialLinkedInterviewIds={new Set(['11111111-1111-4111-8111-111111111111'])}
        onOpenChange={vi.fn()}
        onSaved={vi.fn(async () => {})}
      />,
    );

    expect(screen.getByText('Edit Bot Telegram')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Ganti Platform/i })).not.toBeInTheDocument();
    expect(screen.getByLabelText(/Label di Aplikasi/i)).toHaveValue('Telegram Klinik');
    expect(screen.getByLabelText(/ID Chat \/ Grup Tujuan/i)).toHaveValue('-100123');
    expect(screen.getByLabelText(/ID Topik Forum/i)).toHaveValue('77');
    expect(screen.getByLabelText(/Token Bot Baru \(Opsional\)/i)).toHaveValue('');

    const pasienCheckbox = screen.getByRole('checkbox', { name: /Pengalaman Pasien/i });
    const klinikCheckbox = screen.getByRole('checkbox', { name: /Website Klinik/i });
    expect(pasienCheckbox).toHaveAttribute('aria-checked', 'true');
    expect(klinikCheckbox).toHaveAttribute('aria-checked', 'false');

    await user.click(screen.getByRole('button', { name: 'Informasi cakupan wawancara' }));
    expect(
      await screen.findByText(
        'Centang wawancara tertentu, atau kosongkan untuk meng-backup semua wawancara.',
      ),
    ).toBeInTheDocument();

    await user.click(klinikCheckbox);
    await user.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(await screen.findByText('Simpan perubahan saluran?')).toBeInTheDocument();
  });
});
