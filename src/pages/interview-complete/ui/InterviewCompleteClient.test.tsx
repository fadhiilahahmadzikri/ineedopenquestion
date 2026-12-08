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

  it('renders header, subtitle, celebratory checkmark, and hides closing mascot/audio UI when closing audio is absent', () => {
    render(
      <InterviewCompleteClient
        locale="id-ID"
        title="Terima Kasih Telah Berpartisipasi"
        message="Semua jawaban Anda sudah tersimpan aman."
        closingAudioSrc={null}
        homeHref="/i/riset"
        homeLabel="Wawancara Suara"
      />,
    );

    expect(screen.getByText('Terima Kasih Telah Berpartisipasi')).toBeInTheDocument();
    expect(screen.getByText('Semua jawaban Anda sudah tersimpan aman.')).toBeInTheDocument();
    expect(screen.queryByLabelText('Maskot penutup wawancara')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Suara Penutup/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Wawancara Suara' })).toHaveAttribute('href', '/i/riset');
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
        homeHref="/i/riset"
        homeLabel="Wawancara Suara"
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
