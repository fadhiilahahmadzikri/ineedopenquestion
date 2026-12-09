import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QuestionMascotPreviewModal } from './QuestionMascotPreviewModal';

describe('QuestionMascotPreviewModal', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('detaches speech bubble when idle or ended and reveals kinetic words while audio plays', async () => {
    const listeners = new Map<string, Array<() => void>>();
    const mockAudio = {
      preload: 'auto',
      paused: true,
      currentTime: 0,
      play: vi.fn(async () => Promise.reject(new Error('Autoplay blocked'))),
      pause: vi.fn(() => {
        mockAudio.paused = true;
        listeners.get('pause')?.forEach((fn) => fn());
      }),
      addEventListener: vi.fn((event: string, cb: () => void) => {
        const list = listeners.get(event) ?? [];
        list.push(cb);
        listeners.set(event, list);
      }),
      removeEventListener: vi.fn((event: string, cb: () => void) => {
        const list = listeners.get(event) ?? [];
        listeners.set(
          event,
          list.filter((fn) => fn !== cb),
        );
      }),
    };

    const FakeAudioConstructor = vi.fn(function FakeAudio() {
      return mockAudio;
    });
    vi.stubGlobal('Audio', FakeAudioConstructor);

    render(
      <QuestionMascotPreviewModal
        open
        onOpenChange={() => {}}
        audioUrl="https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUvWxYz/view"
        srt="1\n00:00:00,000 --> 00:00:02,000\nHalo, apa kabar Anda hari ini?"
        fallbackPrompt="Halo, apa kabar Anda hari ini?"
      />,
    );

    const stage = document.querySelector('[data-slot="retro-ghost-stage"]');
    expect(stage).not.toBeNull();
    expect(stage).toHaveClass('relative');

    const sprite = screen.getByRole('img', { name: 'Pratinjau maskot membacakan pertanyaan' });
    expect(sprite).toHaveClass('absolute');
    expect(sprite).not.toHaveClass('fixed');

    expect(screen.queryByText('Halo,')).not.toBeInTheDocument();

    act(() => {
      mockAudio.paused = false;
      listeners.get('play')?.forEach((fn) => fn());
    });

    // While audio is still buffering at t=0, no spoiler bubble is displayed yet.
    expect(screen.queryByText('Halo,')).not.toBeInTheDocument();

    act(() => {
      mockAudio.currentTime = 0.05;
      listeners.get('playing')?.forEach((fn) => fn());
      listeners.get('timeupdate')?.forEach((fn) => fn());
    });

    expect(screen.getByText('Halo,')).toBeInTheDocument();

    act(() => {
      mockAudio.paused = true;
      listeners.get('ended')?.forEach((fn) => fn());
    });

    expect(screen.queryByText('Halo,')).not.toBeInTheDocument();
  });
});
