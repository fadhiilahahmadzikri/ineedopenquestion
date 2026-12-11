import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TooltipProvider } from './tooltip';
import { CopyClipboardButton } from './copy-clipboard-button';

const { toastErrorSpy } = vi.hoisted(() => ({
  toastErrorSpy: vi.fn(),
}));

vi.mock('sonner', () => ({
  toast: {
    error: (...args: unknown[]) => toastErrorSpy(...args),
    success: vi.fn(),
  },
}));

describe('CopyClipboardButton', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('copies raw text, morphs to SVG checkmark animation, and resets cleanly', async () => {
    vi.useFakeTimers();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: writeTextMock },
    });

    render(
      <TooltipProvider>
        <CopyClipboardButton
          value="Pelayanan dokter ramah."
          label="Salin transkrip"
          copiedLabel="Transkrip tersalin"
          resetMs={1200}
        />
      </TooltipProvider>,
    );

    const btn = screen.getByRole('button', { name: 'Salin transkrip' });
    expect(btn).toHaveAttribute('data-copied', 'false');

    await act(async () => {
      fireEvent.click(btn);
      await Promise.resolve();
    });

    expect(writeTextMock).toHaveBeenCalledWith('Pelayanan dokter ramah.');
    const copiedBtn = screen.getByRole('button', { name: 'Transkrip tersalin' });
    expect(copiedBtn).toHaveAttribute('data-copied', 'true');
    expect(copiedBtn.querySelector('.success-check-path')).not.toBeNull();

    act(() => {
      vi.advanceTimersByTime(1250);
    });

    expect(screen.getByRole('button', { name: 'Salin transkrip' })).toHaveAttribute(
      'data-copied',
      'false',
    );
  });

  it('reports error toast without fake copied state when clipboard rejects', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('Permission denied')) },
    });

    render(
      <TooltipProvider>
        <CopyClipboardButton value="Teks" label="Salin teks" copiedLabel="Tersalin" />
      </TooltipProvider>,
    );

    const btn = screen.getByRole('button', { name: 'Salin teks' });
    await act(async () => {
      fireEvent.click(btn);
      await Promise.resolve();
    });

    expect(toastErrorSpy).toHaveBeenCalledWith('Gagal menyalin teks ke clipboard.');
    expect(btn).toHaveAttribute('data-copied', 'false');
  });

  it('disables itself when value is empty', () => {
    render(
      <TooltipProvider>
        <CopyClipboardButton value="" label="Salin kosong" />
      </TooltipProvider>,
    );
    expect(screen.getByRole('button', { name: 'Salin kosong' })).toBeDisabled();
  });
});
