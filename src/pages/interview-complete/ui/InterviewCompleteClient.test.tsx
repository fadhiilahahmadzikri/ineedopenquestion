import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { InterviewCompleteClient } from './InterviewCompleteClient';

const { confettiSpy } = vi.hoisted(() => ({
  confettiSpy: vi.fn(),
}));

vi.mock('canvas-confetti', () => ({
  default: Object.assign((...args: unknown[]) => confettiSpy(...args), {
    reset: vi.fn(),
  }),
}));

describe('InterviewCompleteClient thank-you stage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders header, subtitle, leave guidance, and social links without a fake Wawancara Suara button', () => {
    render(
      <InterviewCompleteClient
        locale="id-ID"
        title="Terima Kasih Telah Berpartisipasi"
        message="Semua jawaban Anda sudah tersimpan aman."
        closingAudioSrc={null}
        socialLinks={[
          {
            id: 'soc-1',
            title: 'Instagram Kami',
            subtitle: '@klinikamanah',
            url: 'https://instagram.com/klinikamanah',
            platformKey: 'instagram',
            sortOrder: 0,
            isEnabled: true,
            createdAt: '2026-12-09T00:00:00.000Z',
            updatedAt: '2026-12-09T00:00:00.000Z',
          },
        ]}
      />,
    );

    expect(screen.getByText('Terima Kasih Telah Berpartisipasi')).toBeInTheDocument();
    expect(screen.getByText('Semua jawaban Anda sudah tersimpan aman.')).toBeInTheDocument();
    expect(
      screen.getByText('Anda sekarang dapat menutup atau meninggalkan halaman ini.'),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Maskot penutup wawancara')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Suara Penutup/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Wawancara Suara' })).not.toBeInTheDocument();

    const igLink = screen.getByRole('link', { name: /Instagram Kami/i });
    expect(igLink).toHaveAttribute('href', 'https://instagram.com/klinikamanah');
    expect(igLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('renders closing mascot stage, transcript box, and safe external CTA when closing audio and action are configured', () => {
    render(
      <InterviewCompleteClient
        locale="id-ID"
        title="Selesai!"
        message="Terima kasih atas waktunya."
        closingAudioSrc="/api/interviews/riset/audio/selesai"
        closingSrt={'1\n00:00:00,000 --> 00:00:02,000\nTerima kasih sudah berbagi cerita.'}
        actionLabel="Kunjungi Portal"
        actionUrl="https://example.org/hasil"
      />,
    );

    expect(screen.getByLabelText('Maskot penutup wawancara')).toBeInTheDocument();
    expect(screen.getByText('Transkrip Pesan Penutup')).toBeInTheDocument();
    expect(screen.getByText('Terima kasih sudah berbagi cerita.')).toBeInTheDocument();

    const ctaLink = screen.getByRole('link', { name: 'Kunjungi Portal' });
    expect(ctaLink).toHaveAttribute('href', 'https://example.org/hasil');
    expect(ctaLink).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
