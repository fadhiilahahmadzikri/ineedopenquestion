import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SelfieFrameRatioDialog } from './SelfieFrameRatioDialog';

describe('SelfieFrameRatioDialog live camera preview and custom ScrubField ratio', () => {
  let trackStopSpy: ReturnType<typeof vi.fn>;
  let getUserMediaSpy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    trackStopSpy = vi.fn();
    getUserMediaSpy = vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: trackStopSpy }],
    });

    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: getUserMediaSpy,
      },
    });
  });

  it('requests live camera stream on open, updates presets and custom ScrubField ratios, and cleans tracks on close', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();

    const { container, rerender } = render(
      <SelfieFrameRatioDialog
        open
        onOpenChange={vi.fn()}
        aspectRatio="4:3"
        customWidth={4}
        customHeight={3}
        onChange={onChange}
      />,
    );

    await waitFor(() => {
      expect(getUserMediaSpy).toHaveBeenCalledWith({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
    });

    const maskPreview = container.parentElement?.querySelector(
      '[data-slot="selfie-ratio-mask-preview"]',
    ) as HTMLElement | null;
    expect(maskPreview).not.toBeNull();
    expect(parseFloat(maskPreview?.style.aspectRatio ?? '0')).toBeCloseTo(4 / 3, 4);

    await user.click(screen.getByRole('radio', { name: /16:9 Lebar/i }));
    expect(onChange).toHaveBeenLastCalledWith({ selfieAspectRatio: '16:9' });

    const widthInput = screen.getByRole('spinbutton', { name: 'Lebar' });
    fireEvent.keyDown(widthInput, { key: 'ArrowUp' });
    expect(onChange).toHaveBeenLastCalledWith({
      selfieAspectRatio: 'custom',
      selfieCustomWidth: 5,
    });

    rerender(
      <SelfieFrameRatioDialog
        open={false}
        onOpenChange={vi.fn()}
        aspectRatio="custom"
        customWidth={5}
        customHeight={3}
        onChange={onChange}
      />,
    );
    expect(trackStopSpy).toHaveBeenCalled();
  });
});
