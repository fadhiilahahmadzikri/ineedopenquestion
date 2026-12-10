import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const enqueueSpy = vi.fn().mockResolvedValue({ previewUrl: 'blob:queued-selfie' });
const captureFrameSpy = vi.fn().mockResolvedValue({
  blob: new Blob([new Uint8Array([1, 2, 3, 4])], { type: 'image/webp' }),
  mime: 'image/webp',
  width: 640,
  height: 480,
});

vi.mock('../model/selfie-outbox', () => ({
  enqueueSelfieUpload: (...args: unknown[]) => enqueueSpy(...args),
}));

vi.mock('../lib/image-encode', () => ({
  captureVideoFrameAsBlob: (...args: unknown[]) => captureFrameSpy(...args),
}));

import { SelfieCaptureStep } from './SelfieCaptureStep';

describe('SelfieCaptureStep seamless full-screen camera UX', () => {
  let trackStopSpy: ReturnType<typeof vi.fn>;
  let getUserMediaSpy: ReturnType<typeof vi.fn>;
  let enumerateDevicesSpy: ReturnType<typeof vi.fn>;
  let objectUrlSpy: ReturnType<typeof vi.spyOn>;
  let revokeUrlSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    window.sessionStorage.clear();
    enqueueSpy.mockClear();
    captureFrameSpy.mockClear();
    trackStopSpy = vi.fn();
    getUserMediaSpy = vi.fn().mockResolvedValue({
      getTracks: () => [{ stop: trackStopSpy }],
    });
    enumerateDevicesSpy = vi.fn().mockResolvedValue([
      { kind: 'videoinput', deviceId: 'front' },
    ]);

    Object.defineProperty(window, 'isSecureContext', {
      configurable: true,
      value: true,
    });
    Object.defineProperty(navigator, 'mediaDevices', {
      configurable: true,
      value: {
        getUserMedia: getUserMediaSpy,
        enumerateDevices: enumerateDevicesSpy,
      },
    });
    objectUrlSpy = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview-frame');
    revokeUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
  });

  afterEach(() => {
    objectUrlSpy.mockRestore();
    revokeUrlSpy.mockRestore();
  });

  it('shows circular mic-styled camera trigger before requesting permissions, opens full camera on click, and queues upload in background', async () => {
    const onCapturedSuccess = vi.fn();

    render(
      <SelfieCaptureStep
        sessionId="ses-ui-1"
        locale="id-ID"
        mode="optional"
        aspectRatioLabel="4:3"
        ratioValue={4 / 3}
        canGoBackToReview={true}
        onCapturedSuccess={onCapturedSuccess}
      />,
    );

    expect(getUserMediaSpy).not.toHaveBeenCalled();
    expect(screen.getByText('4:3')).toBeInTheDocument();

    // First entry auto-opens the privacy disclaimer AlertDialog once before camera interaction.
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mengerti' }));
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    const triggerBtn = screen.getByRole('button', { name: /Buka kamera untuk ambil selfie/i });
    fireEvent.click(triggerBtn);

    await waitFor(() => {
      expect(getUserMediaSpy).toHaveBeenCalledWith({
        video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      });
    });

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();

    const takeBtn = await screen.findByRole('button', { name: /Ambil Foto/i });
    fireEvent.click(takeBtn);

    await waitFor(() => {
      expect(captureFrameSpy).toHaveBeenCalledTimes(1);
    });

    const confirmBtn = await screen.findByRole('button', { name: /Gunakan Foto/i });
    fireEvent.click(confirmBtn);

    await waitFor(() => {
      expect(enqueueSpy).toHaveBeenCalledTimes(1);
      expect(onCapturedSuccess).toHaveBeenCalledWith('blob:queued-selfie');
    });
    expect(trackStopSpy).toHaveBeenCalled();
  });

  it('closes full-screen camera and stops media tracks on Escape key', async () => {
    render(
      <SelfieCaptureStep
        sessionId="ses-ui-2"
        locale="id-ID"
        mode="required"
        aspectRatioLabel="1:1"
        ratioValue={1}
        canGoBackToReview={false}
        onCapturedSuccess={vi.fn()}
      />,
    );

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mengerti' }));
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Buka kamera untuk ambil selfie/i }));
    await screen.findByRole('button', { name: /Ambil Foto/i });

    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.keyUp(document, { key: 'Escape' });

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(trackStopSpy).toHaveBeenCalled();
  });

  it('auto-opens the privacy disclaimer AlertDialog once per sessionId and still reopens on manual button click', async () => {
    const firstRender = render(
      <SelfieCaptureStep
        sessionId="ses-ui-3"
        locale="id-ID"
        mode="required"
        aspectRatioLabel="1:1"
        ratioValue={1}
        canGoBackToReview={false}
        onCapturedSuccess={vi.fn()}
      />,
    );

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    expect(screen.getByText('Penggunaan Foto Selfie')).toBeInTheDocument();
    expect(
      screen.getByText(/Pengaturan wawancara ini: Wajib · Bingkai 1:1\./i),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Mengerti' }));
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    // Re-mounting the same sessionId does NOT auto-open again, but manual button still works.
    firstRender.unmount();
    render(
      <SelfieCaptureStep
        sessionId="ses-ui-3"
        locale="id-ID"
        mode="required"
        aspectRatioLabel="1:1"
        ratioValue={1}
        canGoBackToReview={false}
        onCapturedSuccess={vi.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });

    const disclaimerTrigger = screen.getByRole('button', {
      name: /Privasi & tujuan foto selfie/i,
    });
    fireEvent.click(disclaimerTrigger);

    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Mengerti' }));
    await waitFor(() => {
      expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
    });
  });
});
