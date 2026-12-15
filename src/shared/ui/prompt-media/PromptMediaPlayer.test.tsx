import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PROMPT_MEDIA_EMBED_POLICY } from '@/shared/config';
import { PromptMediaPlayer } from './PromptMediaPlayer';

describe('PromptMediaPlayer video autoplay, mute fallback, and embed fallback', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('retries autoplay muted on NotAllowedError and exposes an unmute toggle', async () => {
    const user = userEvent.setup();
    let callCount = 0;
    const playSpy = vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(() => {
      callCount += 1;
      if (callCount === 1) {
        return Promise.reject(new DOMException('Blocked by autoplay policy', 'NotAllowedError'));
      }
      return Promise.resolve();
    });

    render(
      <PromptMediaPlayer
        media={{
          mode: 'video',
          src: '/api/media/question-media?slug=demo&questionId=q1',
          fallbackEmbedSrc: 'https://drive.google.com/file/d/123/preview',
          externalUrl: 'https://drive.google.com/file/d/123/view',
        }}
        autoPlay
      />,
    );

    await waitFor(() => {
      expect(playSpy).toHaveBeenCalledTimes(2);
    });

    const unmuteBtn = await screen.findByRole('button', {
      name: 'Suara dibisukan · Ketuk untuk Suara',
    });
    await user.click(unmuteBtn);

    expect(playSpy).toHaveBeenCalledTimes(3);
    expect(
      screen.queryByRole('button', { name: 'Suara dibisukan · Ketuk untuk Suara' }),
    ).not.toBeInTheDocument();
  });

  it('pauses video when autoPlay flips to false (Flow-It pause) and swaps to fallback iframe on video error', () => {
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(undefined);
    const pauseSpy = vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});

    const media = {
      mode: 'video' as const,
      src: '/api/admin/media/question-media/preview?url=https%3A%2F%2Fdrive.google.com%2Ffile%2Fd%2F123%2Fview',
      fallbackEmbedSrc: 'https://drive.google.com/file/d/123/preview',
      externalUrl: 'https://drive.google.com/file/d/123/view',
    };

    const { container, rerender } = render(
      <PromptMediaPlayer media={media} title="Video Demo" autoPlay compact />,
    );

    const videoEl = container.querySelector('video');
    expect(videoEl).toBeInTheDocument();

    rerender(<PromptMediaPlayer media={media} title="Video Demo" autoPlay={false} compact />);
    expect(pauseSpy).toHaveBeenCalled();

    fireEvent.error(videoEl!);
    const iframe = screen.getByTitle('Video Demo');
    expect(iframe).toHaveAttribute('src', 'https://drive.google.com/file/d/123/preview');
  });

  it('sets strict-origin-when-cross-origin referrerPolicy and YouTube embed allow permissions on embed iframes', () => {
    render(
      <PromptMediaPlayer
        media={{
          mode: 'embed',
          src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&playsinline=1',
          externalUrl: 'https://youtu.be/dQw4w9WgXcQ',
        }}
        title="Video YouTube"
      />,
    );

    const iframe = screen.getByTitle('Video YouTube');
    expect(iframe).toHaveAttribute(
      'src',
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&playsinline=1',
    );
    expect(iframe).toHaveAttribute('referrerpolicy', PROMPT_MEDIA_EMBED_POLICY.REFERRER_POLICY);
    expect(iframe).toHaveAttribute('allow', PROMPT_MEDIA_EMBED_POLICY.IFRAME_ALLOW);
    expect(screen.getByRole('button', { name: 'Buka Tautan Asli' })).toHaveAttribute(
      'href',
      'https://youtu.be/dQw4w9WgXcQ',
    );
  });

  it('pre-warms YouTube iframe silently with enablejsapi=1&autoplay=0 and triggers playback on reveal without reloading', () => {
    const { rerender } = render(
      <PromptMediaPlayer
        media={{
          mode: 'embed',
          src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&playsinline=1',
          externalUrl: 'https://youtu.be/dQw4w9WgXcQ',
        }}
        title="YouTube Prewarm"
        prewarm
        autoPlay={false}
      />,
    );

    const iframe = screen.getByTitle('YouTube Prewarm') as HTMLIFrameElement;
    const initialSrc = iframe.getAttribute('src') ?? '';
    expect(initialSrc).toContain('enablejsapi=1');
    expect(initialSrc).toContain('autoplay=0');

    const postMessageSpy = vi.fn();
    Object.defineProperty(iframe, 'contentWindow', {
      configurable: true,
      value: { postMessage: postMessageSpy },
    });

    fireEvent.load(iframe);
    expect(postMessageSpy).toHaveBeenCalledWith(
      expect.stringContaining('"event":"listening"'),
      'https://www.youtube-nocookie.com',
    );

    fireEvent(
      window,
      new MessageEvent('message', {
        origin: 'https://www.youtube-nocookie.com',
        data: JSON.stringify({ event: 'onReady' }),
      }),
    );
    expect(postMessageSpy).toHaveBeenCalledWith(
      JSON.stringify({ event: 'command', func: 'mute', args: [] }),
      'https://www.youtube-nocookie.com',
    );
    expect(postMessageSpy).toHaveBeenCalledWith(
      JSON.stringify({ event: 'command', func: 'playVideo', args: [] }),
      'https://www.youtube-nocookie.com',
    );

    rerender(
      <PromptMediaPlayer
        media={{
          mode: 'embed',
          src: 'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1&rel=0&playsinline=1',
          externalUrl: 'https://youtu.be/dQw4w9WgXcQ',
        }}
        title="YouTube Prewarm"
        prewarm
        autoPlay
      />,
    );

    expect(iframe.getAttribute('src')).toBe(initialSrc);
    expect(postMessageSpy).toHaveBeenCalledWith(
      JSON.stringify({ event: 'command', func: 'unMute', args: [] }),
      'https://www.youtube-nocookie.com',
    );
  });
});
