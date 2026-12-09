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

  it('renders padded header with info tooltip, shelter presets without subtitles, and synced 4-edge studio anchor knobs', async () => {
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

    // Subtitles on presets and paragraph hint beneath preview are omitted in minimalist mode
    expect(screen.queryByText(/Bingkai lebar ala desktop/i)).not.toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Info area potongan bingkai selfie' }),
    ).toBeInTheDocument();

    const maskPreview = container.parentElement?.querySelector(
      '[data-slot="selfie-ratio-mask-preview"]',
    ) as HTMLElement | null;
    expect(maskPreview).not.toBeNull();
    expect(parseFloat(maskPreview?.style.aspectRatio ?? '0')).toBeCloseTo(4 / 3, 4);

    // 4 interactive edge anchor knobs (top, right, bottom, left) are present and adjust custom ratio seamlessly
    const topKnob = screen.getByRole('slider', { name: /tepi atas/i });
    const rightKnob = screen.getByRole('slider', { name: /tepi kanan/i });
    const bottomKnob = screen.getByRole('slider', { name: /tepi bawah/i });
    const leftKnob = screen.getByRole('slider', { name: /tepi kiri/i });
    expect(topKnob).toBeInTheDocument();
    expect(bottomKnob).toBeInTheDocument();
    expect(leftKnob).toBeInTheDocument();

    fireEvent.keyDown(rightKnob, { key: 'ArrowRight' });
    expect(onChange).toHaveBeenLastCalledWith({
      selfieAspectRatio: 'custom',
      selfieCustomWidth: 5,
      selfieCustomHeight: 3,
    });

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
