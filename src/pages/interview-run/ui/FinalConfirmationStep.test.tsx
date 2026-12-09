import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FinalConfirmationStep } from './FinalConfirmationStep';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

describe('FinalConfirmationStep lock & conditional selfie disclaimer', () => {
  const baseProps = {
    sessionId: '11111111-1111-4111-8111-111111111111',
    slug: 'clinic-feedback',
    locale: 'id-ID',
    answerCount: 3,
    selfieMode: 'optional' as const,
    aspectRatioLabel: '16:9',
    hasSelfie: true,
    selfieSrc: 'blob:selfie-preview',
    ratioValue: 16 / 9,
    pendingCount: 0,
    failedCount: 0,
    firstFailedCode: null,
    selfieSyncPending: false,
    selfieSyncFailed: false,
    selfieSyncErrorCode: null,
    onRetrySync: vi.fn(),
    onRetrySelfieSync: vi.fn(),
    onBeforeComplete: vi.fn().mockResolvedValue(true),
    onChangeSelfie: vi.fn(),
    onBackToReview: vi.fn(),
  };

  it('disables submit, retake selfie, and back-to-review buttons while background sync processes run', () => {
    const { rerender } = render(<FinalConfirmationStep {...baseProps} selfieSyncPending />);

    expect(screen.getByRole('button', { name: 'Kirim jawaban' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Ganti foto selfie' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Kembali ke ulasan jawaban' })).toBeDisabled();

    rerender(<FinalConfirmationStep {...baseProps} pendingCount={1} />);

    expect(screen.getByRole('button', { name: 'Kirim jawaban' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Ganti foto selfie' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Kembali ke ulasan jawaban' })).toBeDisabled();

    rerender(<FinalConfirmationStep {...baseProps} />);

    expect(screen.getByRole('button', { name: 'Kirim jawaban' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Ganti foto selfie' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Kembali ke ulasan jawaban' })).toBeEnabled();
  });

  it('opens the privacy disclaimer AlertDialog showing interview-specific selfie mode & ratio', async () => {
    render(<FinalConfirmationStep {...baseProps} />);

    fireEvent.click(screen.getByRole('button', { name: /Privasi & tujuan foto selfie/i }));

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(
      screen.getByText(/Pengaturan wawancara ini: Opsional · Bingkai 16:9\./i),
    ).toBeInTheDocument();
  });
});
