import { fireEvent, render, screen, waitFor } from '@testing-library/react';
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

describe('AddDestinationDialog signature section modal, on-demand hints, and remote Topper', () => {
  it('renders signature GroupedSection layout, moves ZIP limits into InfoTooltip, and supports remote Cakupan Wawancara Topper in Create mode', async () => {
    const user = userEvent.setup();
    render(
      <AddDestinationDialog
        open={true}
        interviews={SAMPLE_INTERVIEWS}
        onOpenChange={vi.fn()}
        onCreated={vi.fn(async () => {})}
      />,
    );

    expect(screen.getByText('Pilih Saluran Webhook')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Layanan Tujuan' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Discord Webhook/i }));
    expect(screen.getByText('Hubungkan Discord Webhook')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Identitas Saluran' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Konfigurasi & Kredensial' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cakupan Pengiriman' })).toBeInTheDocument();

    // Limit context lives in InfoTooltip instead of bloated inline subtitle copy
    expect(
      screen.queryByText(/Batas ukuran tiap bagian ZIP untuk platform ini adalah/i),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: 'Informasi batas ukuran Discord Webhook' }),
    );
    expect(
      await screen.findByText(/Batas ukuran tiap bagian ZIP untuk Discord Webhook adalah 9\.00 MB\./i),
    ).toBeInTheDocument();

    // Remote control trigger opens standalone stacked TopperMultiSelectDrawer even in Create mode
    expect(screen.queryByRole('checkbox', { name: /Pengalaman Pasien/i })).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cakupan wawancara: Semua wawancara' }));
    expect(await screen.findByRole('heading', { name: 'Cakupan Wawancara' })).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: /Pengalaman Pasien/i }));
    await user.click(screen.getByRole('button', { name: 'Selesai' }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Cakupan Wawancara' })).not.toBeInTheDocument();
    });
    expect(
      screen.getByRole('button', { name: 'Cakupan wawancara: Pengalaman Pasien' }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Ganti Platform/i }));
    expect(screen.getByText('Pilih Saluran Webhook')).toBeInTheDocument();
  });

  it('reveals input hints strictly on focus and validates Zod errors on blur', async () => {
    const user = userEvent.setup();
    render(
      <AddDestinationDialog
        open={true}
        interviews={SAMPLE_INTERVIEWS}
        onOpenChange={vi.fn()}
        onCreated={vi.fn(async () => {})}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Discord Webhook/i }));
    const nameInput = screen.getByLabelText(/Label di Aplikasi/i);
    const urlInput = screen.getByLabelText(/Alamat Webhook Discord/i);

    expect(screen.queryByText(/Buka Edit Channel di Discord/i)).not.toBeInTheDocument();

    fireEvent.focus(urlInput);
    expect(screen.getByText(/Buka Edit Channel di Discord/i)).toBeInTheDocument();

    fireEvent.blur(urlInput);
    expect(screen.queryByText(/Buka Edit Channel di Discord/i)).not.toBeInTheDocument();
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

  it('opens Edit mode prefilled cleanly without inline checklist bloat and toggles Cakupan Wawancara via Topper', async () => {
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

    // Inline checkboxes are NOT mounted inside dialog body before clicking the Topper trigger
    expect(screen.queryByRole('checkbox', { name: /Pengalaman Pasien/i })).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: 'Cakupan wawancara: Pengalaman Pasien' }),
    );
    expect(await screen.findByRole('heading', { name: 'Cakupan Wawancara' })).toBeInTheDocument();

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
    await user.click(screen.getByRole('button', { name: 'Selesai' }));
    await waitFor(() => {
      expect(screen.queryByRole('heading', { name: 'Cakupan Wawancara' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: 'Cakupan wawancara: 2 wawancara' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Simpan Perubahan' }));
    expect(await screen.findByText('Simpan perubahan saluran?')).toBeInTheDocument();
  });
});
