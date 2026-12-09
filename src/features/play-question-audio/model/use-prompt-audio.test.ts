import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePromptAudio } from './use-prompt-audio';

describe('usePromptAudio', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('auto-plays audio headlessly on mount and fires onAutoEnded when finished', async () => {
    const onAutoEnded = vi.fn();
    let endedHandler: (() => void) | undefined;

    vi.spyOn(window, 'Audio').mockImplementation(function MockAudio() {
      const instance = {
        preload: 'auto',
        paused: false,
        currentTime: 0,
        addEventListener: vi.fn((event: string, cb: () => void) => {
          if (event === 'ended') endedHandler = cb;
        }),
        removeEventListener: vi.fn(),
        play: vi.fn().mockResolvedValue(undefined),
        pause: vi.fn(),
      };
      return instance as unknown as HTMLAudioElement;
    });

    const { result } = renderHook(() =>
      usePromptAudio({
        src: '/api/media/question-audio?slug=uji&questionId=p1',
        questionId: 'p1',
        onAutoEnded,
      }),
    );

    expect(result.current.hasAudio).toBe(true);
    expect(result.current.hasCompletedOnce).toBe(false);
    act(() => {
      endedHandler?.();
    });
    expect(result.current.hasCompletedOnce).toBe(true);
    expect(onAutoEnded).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.toggleOrReplay();
    });
    act(() => {
      endedHandler?.();
    });
    expect(onAutoEnded).toHaveBeenCalledTimes(2);
  });

  it('marks playbackBlocked smoothly when autoplay rejects and allows manual replay via speaker button', async () => {
    const playSpy = vi
      .fn()
      .mockRejectedValueOnce(new DOMException('NotAllowedError'))
      .mockResolvedValueOnce(undefined);

    vi.spyOn(window, 'Audio').mockImplementation(function MockAudio() {
      const instance = {
        preload: 'auto',
        paused: true,
        currentTime: 0,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        play: playSpy,
        pause: vi.fn(),
      };
      return instance as unknown as HTMLAudioElement;
    });

    const { result } = renderHook(() =>
      usePromptAudio({
        src: '/api/media/question-audio?slug=uji&questionId=p1',
        questionId: 'p1',
        onAutoEnded: vi.fn(),
      }),
    );

    await act(async () => {
      await Promise.resolve();
    });

    expect(result.current.playbackBlocked).toBe(true);

    act(() => {
      result.current.toggleOrReplay();
    });
    expect(playSpy).toHaveBeenCalledTimes(2);
  });

  it('skips autoplay when autoPlay is false while keeping manual speaker replay ready', () => {
    const playSpy = vi.fn().mockResolvedValue(undefined);
    vi.spyOn(window, 'Audio').mockImplementation(function MockAudio() {
      const instance = {
        preload: 'auto',
        paused: true,
        currentTime: 0,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        play: playSpy,
        pause: vi.fn(),
      };
      return instance as unknown as HTMLAudioElement;
    });

    const { result } = renderHook(() =>
      usePromptAudio({
        src: '/api/media/question-audio?slug=uji&questionId=p1',
        questionId: 'p1',
        autoPlay: false,
        onAutoEnded: vi.fn(),
      }),
    );

    expect(playSpy).not.toHaveBeenCalled();

    act(() => {
      result.current.toggleOrReplay();
    });
    expect(playSpy).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.replayAudio();
    });
    expect(playSpy).toHaveBeenCalledTimes(2);
    expect(result.current.currentTimeSec).toBe(0);
  });
});
