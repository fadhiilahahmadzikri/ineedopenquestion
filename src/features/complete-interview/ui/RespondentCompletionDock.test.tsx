import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { RESPONDENT_COMPLETION_CONFIG } from '@/shared/config';
import { RespondentCompletionDock } from './RespondentCompletionDock';

describe('RespondentCompletionDock', () => {
  it('blocks completion while transcripts are pending, keeps stay-on-page status visible, and unlocks once ready', () => {
    const { rerender, container } = render(
      <RespondentCompletionDock
        locale="id-ID"
        pendingUploadCount={0}
        pendingTranscriptCount={2}
        renderAction={(disabled) => (
          <button type="button" disabled={disabled}>
            Selesaikan Wawancara
          </button>
        )}
      />,
    );

    const dock = container.querySelector('[data-slot="respondent-completion-dock"]');
    expect(dock).toHaveClass('fixed', 'inset-x-0', 'bottom-0');
    expect(dock?.innerHTML).toContain('bg-transparent');
    expect(dock?.innerHTML).not.toContain('bg-background/95');

    expect(screen.getByRole('button', { name: 'Selesaikan Wawancara' })).toBeDisabled();
    expect(
      screen.getByText('Sebentar lagi selesai, jangan tinggalkan halaman ini'),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Lihat status proses' }));
    expect(screen.getAllByText('Sebentar lagi selesai, jangan tinggalkan halaman ini').length).toBe(
      2,
    );

    rerender(
      <RespondentCompletionDock
        locale="id-ID"
        pendingUploadCount={0}
        pendingTranscriptCount={0}
        renderAction={(disabled) => (
          <button type="button" disabled={disabled}>
            Selesaikan Wawancara
          </button>
        )}
      />,
    );

    for (const btn of screen.getAllByRole('button', { name: 'Selesaikan Wawancara' })) {
      expect(btn).toBeEnabled();
    }
    expect(screen.getByText('Semua jawaban sudah siap!')).toBeInTheDocument();
  });

  it('unlocks completion CTA after transcript wait timeout so slow STT never strands respondents', () => {
    vi.useFakeTimers();
    try {
      render(
        <RespondentCompletionDock
          locale="id-ID"
          pendingUploadCount={0}
          pendingTranscriptCount={1}
          renderAction={(disabled) => (
            <button type="button" disabled={disabled}>
              Lanjutkan
            </button>
          )}
        />,
      );

      expect(screen.getByRole('button', { name: 'Lanjutkan' })).toBeDisabled();

      act(() => {
        vi.advanceTimersByTime(RESPONDENT_COMPLETION_CONFIG.TRANSCRIPT_WAIT_TIMEOUT_MS + 100);
      });

      expect(screen.getByRole('button', { name: 'Lanjutkan' })).toBeEnabled();
      expect(
        screen.getByText(
          'Penyusunan transkrip butuh waktu lebih lama, tapi jawabanmu sudah tersimpan aman. Kamu boleh lanjut sekarang.',
        ),
      ).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
