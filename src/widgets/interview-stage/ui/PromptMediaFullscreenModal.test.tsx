import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedPromptMedia } from '@/entities/interview';
import { PromptMediaFullscreenModal } from './PromptMediaFullscreenModal';

const LANDSCAPE_MEDIA: ResolvedPromptMedia = {
  rawUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view',
  mode: 'embed',
  src: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/preview',
  externalUrl: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view',
  thumbnailUrl: null,
  driveFileId: '1AbCdEfGhIjKlMnOpQr',
  providerLabel: 'Google Drive',
  supportsEndedEvent: false,
  orientation: 'landscape',
  autoRotate: true,
  autoPlayAfterAudio: true,
};

describe('PromptMediaFullscreenModal', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('requests fullscreen & landscape lock when opened, unlocks on close, and lets user toggle 90° rotation or skip', async () => {
    const user = userEvent.setup();
    const onComplete = vi.fn();
    const lockSpy = vi.fn().mockResolvedValue(undefined);
    const unlockSpy = vi.fn();

    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
      configurable: true,
      value: vi.fn().mockResolvedValue(undefined),
    });
    Object.defineProperty(window.screen, 'orientation', {
      configurable: true,
      value: {
        lock: lockSpy,
        unlock: unlockSpy,
      },
    });

    const { rerender } = render(
      <PromptMediaFullscreenModal
        open
        locale="id-ID"
        media={LANDSCAPE_MEDIA}
        questionPrompt="Bagaimana tanggapan Anda terhadap video demo berikut?"
        onComplete={onComplete}
      />,
    );

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    await waitFor(() => {
      expect(lockSpy).toHaveBeenCalledWith('landscape');
    });

    await user.click(screen.getByRole('button', { name: 'Putar 90°' }));
    expect(screen.getByRole('button', { name: 'Normal' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Lewati & Langsung Jawab' }));
    expect(onComplete).toHaveBeenCalledTimes(1);

    rerender(
      <PromptMediaFullscreenModal
        open={false}
        locale="id-ID"
        media={LANDSCAPE_MEDIA}
        questionPrompt="Bagaimana tanggapan Anda terhadap video demo berikut?"
        onComplete={onComplete}
      />,
    );
    expect(unlockSpy).toHaveBeenCalled();
  });
});
