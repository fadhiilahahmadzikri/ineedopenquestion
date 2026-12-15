import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { usePromptAudio, type PromptAudioDiagnosticEvent } from './use-prompt-audio';

function createMockHtmlAudio() {
  const listeners = new Map<string, Set<() => void>>();
  const instance = {
    src: '',
    preload: 'auto',
    muted: false,
    paused: false,
    readyState: 4,
    currentTime: 0,
    load: vi.fn(),
    addEventListener: vi.fn((event: string, cb: () => void) => {
      if (!listeners.has(event)) listeners.set(event, new Set());
      listeners.get(event)!.add(cb);
    }),
    removeEventListener: vi.fn((event: string, cb: () => void) => {
      listeners.get(event)?.delete(cb);
    }),
    play: vi.fn().mockResolvedValue(undefined),
    pause: vi.fn(),
  };
  return {
    instance: instance as unknown as HTMLAudioElement,
    raw: instance,
    emit(event: string) {
      for (const cb of listeners.get(event) ?? []) cb();
    },
  };
}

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

  it('reuses a single unlocked <audio> element across question transitions and handles stall + retry', async () => {
    vi.useFakeTimers();
    const audioMock = createMockHtmlAudio();
    const audioCtorSpy = vi
      .spyOn(window, 'Audio')
      .mockImplementation(function MockAudio() {
        return audioMock.instance;
      });
    const diagnostics: PromptAudioDiagnosticEvent[] = [];

    const { result, rerender } = renderHook(
      ({ src, questionId }: { src: string | null; questionId: string }) =>
        usePromptAudio({
          src,
          questionId,
          onAutoEnded: vi.fn(),
          onDiagnostic: (event) => diagnostics.push(event),
        }),
      { initialProps: { src: null as string | null, questionId: '__opening__' } },
    );

    act(() => {
      result.current.unlockAudio();
    });
    expect(audioCtorSpy).toHaveBeenCalledTimes(1);

    rerender({ src: '/api/media/question-audio?slug=uji&questionId=q1', questionId: 'q1' });
    rerender({ src: '/api/media/question-audio?slug=uji&questionId=q2', questionId: 'q2' });
    expect(audioCtorSpy).toHaveBeenCalledTimes(1);

    act(() => {
      vi.advanceTimersByTime(QUESTION_AUDIO_CONFIG.CLIENT_STALL_UNLOCK_MS + 50);
    });
    expect(result.current.loadStalled).toBe(true);
    expect(diagnostics.some((e) => e.type === 'audio.stall_detected' && e.questionId === 'q2')).toBe(
      true,
    );

    // Exhaust client retries via repeated error events
    for (let i = 0; i <= QUESTION_AUDIO_CONFIG.CLIENT_RETRY_DELAYS_MS.length; i += 1) {
      act(() => {
        audioMock.emit('error');
      });
      if (i < QUESTION_AUDIO_CONFIG.CLIENT_RETRY_DELAYS_MS.length) {
        act(() => {
          vi.advanceTimersByTime(QUESTION_AUDIO_CONFIG.CLIENT_RETRY_DELAYS_MS[i]! + 10);
        });
      }
    }

    expect(result.current.loadFailed).toBe(true);
    expect(diagnostics.some((e) => e.type === 'audio.playback_error' && e.questionId === 'q2')).toBe(
      true,
    );
    vi.useRealTimers();
  });
});
