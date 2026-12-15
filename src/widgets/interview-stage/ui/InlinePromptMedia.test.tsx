import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ResolvedPromptMedia } from '@/entities/interview';
import { InlinePromptMedia } from './InlinePromptMedia';

const YOUTUBE_MEDIA: ResolvedPromptMedia = {
  rawUrl: 'https://youtu.be/dQw4w9WgXcQ',
  mode: 'embed',
  src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&playsinline=1',
  externalUrl: 'https://youtu.be/dQw4w9WgXcQ',
  thumbnailUrl: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
  driveFileId: null,
  providerLabel: 'YouTube',
  supportsEndedEvent: false,
  orientation: 'landscape',
  autoRotate: true,
  autoPlayAfterAudio: true,
  hasPostMediaAudio: false,
  revealQuestionAfterMedia: true,
};

function setViewportSize(width: number, height: number) {
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: width });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: height });
}

describe('InlinePromptMedia', () => {
  afterEach(() => {
    setViewportSize(1024, 768);
    vi.restoreAllMocks();
  });

  it('pre-warms silently when hidden, reveals inline without modal chrome, and keeps same iframe instance', () => {
    setViewportSize(390, 844);
    const { container, rerender } = render(
      <InlinePromptMedia
        locale="id-ID"
        media={YOUTUBE_MEDIA}
        visible={false}
        autoPlay={false}
        prewarm
        questionPrompt="Bagaimana tanggapan Anda terhadap video ini?"
      />,
    );

    const wrapper = container.querySelector('[data-slot="inline-prompt-media"]');
    expect(wrapper).toHaveAttribute('aria-hidden', 'true');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.queryByText(/Media Pendamping/i)).not.toBeInTheDocument();

    const prewarmIframe = container.querySelector('iframe');
    expect(prewarmIframe).toBeInTheDocument();
    expect(prewarmIframe?.getAttribute('src')).toContain('autoplay=0');
    expect(prewarmIframe?.getAttribute('src')).toContain('enablejsapi=1');

    rerender(
      <InlinePromptMedia
        locale="id-ID"
        media={YOUTUBE_MEDIA}
        visible
        autoPlay
        prewarm
        questionPrompt="Bagaimana tanggapan Anda terhadap video ini?"
      />,
    );

    expect(wrapper).toHaveAttribute('aria-hidden', 'false');
    expect(container.querySelector('iframe')).toBe(prewarmIframe);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Layar penuh' })).toBeInTheDocument();
  });

  it('toggles manual fullscreen and auto-expands into fullscreen on compact landscape rotation without CSS 90deg rotate', async () => {
    setViewportSize(390, 844);
    const user = userEvent.setup();
    const requestFullscreenSpy = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(HTMLElement.prototype, 'requestFullscreen', {
      configurable: true,
      value: requestFullscreenSpy,
    });

    const { container } = render(
      <InlinePromptMedia
        locale="id-ID"
        media={YOUTUBE_MEDIA}
        visible
        autoPlay
        prewarm={false}
        questionPrompt="Lihat video demo produk"
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Layar penuh' }));
    const dialog = screen.getByRole('dialog', { name: 'Lihat video demo produk' });
    expect(dialog).toBeInTheDocument();
    expect(dialog.className).not.toContain('rotate-90');
    expect(requestFullscreenSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Keluar layar penuh' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    act(() => {
      setViewportSize(844, 390);
      fireEvent(window, new Event('resize'));
    });

    const rotatedFrame = container.querySelector('[data-slot="prompt-media-frame"]');
    expect(rotatedFrame).toHaveAttribute('role', 'dialog');
    expect(rotatedFrame?.className).not.toContain('rotate-90');

    act(() => {
      setViewportSize(390, 844);
      fireEvent(window, new Event('resize'));
    });

    expect(container.querySelector('[data-slot="prompt-media-frame"]')).not.toHaveAttribute('role');
  });
});
