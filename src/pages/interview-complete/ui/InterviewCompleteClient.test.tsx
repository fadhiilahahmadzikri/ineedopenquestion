import { act, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('choreographs checkmark draw first, then confetti + heading morph, then social links footer & plain bottom leave guidance', () => {
    const { container } = render(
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

    const shell = container.querySelector('[data-slot="complete-modal-shell"]');
    expect(shell).toBeInTheDocument();
    expect(screen.queryByText('Terima Kasih Telah Berpartisipasi')).not.toBeInTheDocument();
    expect(screen.queryByText('Semua jawaban Anda sudah tersimpan aman.')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Instagram Kami/i })).not.toBeInTheDocument();
    expect(confettiSpy).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(790);
    });

    expect(confettiSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        disableForReducedMotion: false,
      }),
    );
    expect(screen.getByText('Terima Kasih Telah Berpartisipasi')).toBeInTheDocument();
    expect(screen.getByText('Semua jawaban Anda sudah tersimpan aman.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Instagram Kami/i })).not.toBeInTheDocument();
    expect(
      screen.queryByText('Anda sekarang dapat menutup atau meninggalkan halaman ini.'),
    ).not.toBeInTheDocument();

    act(() => {
      vi.advanceTimersByTime(360);
    });

    const leaveHint = screen.getByText('Anda sekarang dapat menutup atau meninggalkan halaman ini.');
    expect(leaveHint).toBeInTheDocument();
    expect(shell).not.toContainElement(leaveHint);
    const createOwnButton = screen.getByRole('button', { name: 'Buat wawancara mu sendiri' });
    expect(createOwnButton).toBeInTheDocument();
    expect(createOwnButton).toHaveClass('bg-primary');
    expect(createOwnButton.querySelector('svg')).not.toBeNull();

    const footerTray = container.querySelector('[data-slot="complete-modal-footer"]');
    expect(footerTray).toBeInTheDocument();
    const igLink = within(footerTray as HTMLElement).getByRole('link', { name: /Instagram Kami/i });
    expect(igLink).toHaveAttribute('href', 'https://instagram.com/klinikamanah');
    expect(igLink).toHaveAttribute('rel', 'noopener noreferrer');
    expect(screen.queryByLabelText('Maskot penutup wawancara')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Suara Penutup/i })).not.toBeInTheDocument();
  });

  it('renders closing mascot overlay outside card with replay control inside terrain shell and no transcript box', () => {
    const { container } = render(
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

    act(() => {
      vi.advanceTimersByTime(1200);
    });

    const mascot = screen.getByLabelText('Maskot penutup wawancara');
    expect(mascot).toBeInTheDocument();
    expect(screen.queryByText('Transkrip Pesan Penutup')).not.toBeInTheDocument();

    const terrain = container.querySelector('[data-slot="closing-mascot-terrain"]');
    expect(terrain).toBeInTheDocument();
    expect(terrain).not.toContainElement(mascot);
    const replayBtn = within(terrain as HTMLElement).getByRole('button', {
      name: /Pesan Penutup|Suara Penutup/i,
    });
    expect(replayBtn).toBeInTheDocument();

    const footerTray = container.querySelector('[data-slot="complete-modal-footer"]');
    const ctaLink = within(footerTray as HTMLElement).getByRole('link', {
      name: 'Kunjungi Portal',
    });
    expect(ctaLink).toHaveAttribute('href', 'https://example.org/hasil');
    expect(ctaLink).toHaveAttribute('rel', 'noopener noreferrer');
  });
});
