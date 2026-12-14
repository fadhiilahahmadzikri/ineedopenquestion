import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_ROUTES } from '@/shared/config';
import { createEmptyBuilderDraft, END_NODE_ID } from './builder';
import { useFlowchartFlowIt } from './use-flowchart-flow-it';

describe('useFlowchartFlowIt Beat 3 post-media audio', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('plays Beat 3 post-media closing audio in Flow It after completeMediaStep before advancing', () => {
    const createdAudios: Array<{
      src: string;
      currentTime: number;
      paused: boolean;
      onplaying: (() => void) | null;
      oncanplay: (() => void) | null;
      onended: (() => void) | null;
      play: ReturnType<typeof vi.fn>;
      pause: ReturnType<typeof vi.fn>;
      load: ReturnType<typeof vi.fn>;
      removeAttribute: ReturnType<typeof vi.fn>;
    }> = [];

    class MockAudio {
      src: string;
      crossOrigin: string | null = null;
      currentTime = 0;
      paused = false;
      onplaying: (() => void) | null = null;
      oncanplay: (() => void) | null = null;
      ontimeupdate: (() => void) | null = null;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play = vi.fn().mockResolvedValue(undefined);
      pause = vi.fn(() => {
        this.paused = true;
      });
      load = vi.fn();
      removeAttribute = vi.fn();
      constructor(src: string) {
        this.src = src;
        createdAudios.push(this);
      }
    }
    vi.stubGlobal('Audio', MockAudio);

    const draft = createEmptyBuilderDraft();
    draft.startId = 'p1';
    draft.questions = [
      {
        id: 'p1',
        type: 'open',
        prompt: 'Bagaimana pendapatmu setelah lihat video?',
        helper: '',
        promptAudioUrl: 'https://cdn.example.com/bridging.mp3',
        promptMedia: {
          url: 'https://cdn.example.com/clip.mp4',
          postMediaAudioUrl: 'https://cdn.example.com/closing.mp3',
          postMediaAudioSrt: '1\n00:00:00,000 --> 00:00:02,000\nNah setelah lihat klip tadi',
        },
        optional: false,
        maxAnswerSeconds: 60,
        next: 'p2',
      },
      {
        id: 'p2',
        type: 'open',
        prompt: 'Pertanyaan 2',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: END_NODE_ID,
      },
    ];

    const { result } = renderHook(() => useFlowchartFlowIt({ draft }));

    act(() => {
      result.current.startFlowIt();
    });
    expect(result.current.state.phase).toBe('loading_audio');

    act(() => {
      createdAudios[0]!.onplaying?.();
    });
    expect(result.current.state.phase).toBe('playing_audio');

    act(() => {
      createdAudios[0]!.onended?.();
    });
    expect(result.current.state.phase).toBe('playing_media');

    act(() => {
      result.current.completeMediaStep('p1');
    });
    expect(result.current.state.phase).toBe('loading_post_media_audio');
    expect(createdAudios[1]!.src).toBe(
      API_ROUTES.ADMIN_QUESTION_AUDIO_PREVIEW('https://cdn.example.com/closing.mp3'),
    );

    act(() => {
      createdAudios[1]!.onplaying?.();
    });
    expect(result.current.state.phase).toBe('playing_post_media_audio');

    act(() => {
      result.current.pauseFlowIt();
    });
    expect(result.current.state.phase).toBe('paused');
    expect(result.current.state.pausedFromPhase).toBe('playing_post_media_audio');

    act(() => {
      result.current.resumeFlowIt();
    });
    expect(result.current.state.phase).toBe('playing_post_media_audio');

    act(() => {
      createdAudios[1]!.onended?.();
    });
    expect(result.current.state.currentNodeId).toBe('p2');
    expect(result.current.state.phase).toBe('holding');
  });
});
