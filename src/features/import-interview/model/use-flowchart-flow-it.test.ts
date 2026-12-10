import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_ROUTES, FLOWCHART_SIMULATION_CONFIG } from '@/shared/config';
import { createEmptyBuilderDraft, END_NODE_ID } from './builder';
import { useFlowchartFlowIt } from './use-flowchart-flow-it';

describe('useFlowchartFlowIt', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('waits SILENT_STEP_HOLD_MS on silent open questions, skips disabled nodes, pauses at binary branches, and finishes at End', () => {
    const draft = createEmptyBuilderDraft();
    draft.startId = 'p1';
    draft.questions = [
      {
        id: 'p1',
        type: 'open',
        prompt: 'Pertanyaan 1',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'p_disabled',
      },
      {
        id: 'p_disabled',
        type: 'open',
        prompt: 'Dinonaktifkan',
        helper: '',
        promptAudioUrl: '',
        disabled: true,
        optional: false,
        maxAnswerSeconds: 60,
        next: 'p_bin',
      },
      {
        id: 'p_bin',
        type: 'binary',
        prompt: 'Pertanyaan Cabang',
        helper: '',
        promptAudioUrl: '',
        positiveLabel: 'Pernah',
        positiveNext: END_NODE_ID,
        negativeLabel: 'Belum pernah',
        negativeNext: 'p_end_branch',
      },
      {
        id: 'p_end_branch',
        type: 'open',
        prompt: 'Cabang lanjutan',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: END_NODE_ID,
      },
    ];

    const onFocusNode = vi.fn();
    const { result } = renderHook(() => useFlowchartFlowIt({ draft, onFocusNode }));

    act(() => {
      result.current.startFlowIt();
    });

    expect(result.current.isPlaying).toBe(true);
    expect(result.current.state.phase).toBe('holding');
    expect(result.current.state.currentNodeId).toBe('p1');
    expect(onFocusNode).toHaveBeenCalledWith('p1');

    act(() => {
      vi.advanceTimersByTime(FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS);
    });

    // Should have skipped p_disabled and entered p_bin
    expect(result.current.state.currentNodeId).toBe('p_bin');
    expect(result.current.state.phase).toBe('holding');

    act(() => {
      vi.advanceTimersByTime(FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS);
    });

    expect(result.current.state.phase).toBe('awaiting_branch');
    expect(result.current.state.pendingBinaryNodeId).toBe('p_bin');
    expect(result.current.state.branchFlickerPolarity).toBe('positive');

    act(() => {
      vi.advanceTimersByTime(FLOWCHART_SIMULATION_CONFIG.BRANCH_FLICKER_STEP_MS);
    });
    expect(result.current.state.branchFlickerPolarity).toBe('negative');

    act(() => {
      vi.advanceTimersByTime(FLOWCHART_SIMULATION_CONFIG.BRANCH_FLICKER_STEP_MS);
    });
    expect(result.current.state.branchFlickerPolarity).toBe('positive');

    act(() => {
      vi.advanceTimersByTime(FLOWCHART_SIMULATION_CONFIG.BRANCH_FLICKER_STEP_MS);
    });
    expect(result.current.state.branchFlickerPolarity).toBe('negative');

    act(() => {
      vi.advanceTimersByTime(FLOWCHART_SIMULATION_CONFIG.BRANCH_FLICKER_STEP_MS);
    });
    expect(result.current.state.branchFlickerPolarity).toBeNull();

    act(() => {
      result.current.chooseBranch('p_bin', 'negative');
    });

    expect(result.current.state.currentNodeId).toBe('p_end_branch');
    expect(result.current.state.phase).toBe('holding');

    act(() => {
      vi.advanceTimersByTime(FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS);
    });

    expect(result.current.state.currentNodeId).toBe(END_NODE_ID);
    expect(result.current.state.phase).toBe('completed');

    act(() => {
      vi.advanceTimersByTime(FLOWCHART_SIMULATION_CONFIG.END_SCREEN_HOLD_MS);
    });

    expect(result.current.isPlaying).toBe(false);
    expect(result.current.state.phase).toBe('idle');
  });

  it('enters loading_audio during initialization, transitions to playing_audio on playback, and completes on ended', () => {
    const createdAudios: Array<{
      src: string;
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
      onplaying: (() => void) | null = null;
      oncanplay: (() => void) | null = null;
      onended: (() => void) | null = null;
      onerror: (() => void) | null = null;
      play = vi.fn().mockResolvedValue(undefined);
      pause = vi.fn();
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
        prompt: 'Dengan audio',
        helper: '',
        promptAudioUrl: 'https://drive.google.com/file/d/abc123def456/view',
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
    expect(createdAudios).toHaveLength(1);
    expect(createdAudios[0]!.src).toBe(
      API_ROUTES.ADMIN_QUESTION_AUDIO_PREVIEW(
        'https://drive.google.com/file/d/abc123def456/view',
      ),
    );

    act(() => {
      createdAudios[0]!.onplaying?.();
    });

    expect(result.current.state.phase).toBe('playing_audio');

    act(() => {
      createdAudios[0]!.onended?.();
    });

    expect(result.current.state.currentNodeId).toBe(END_NODE_ID);
    expect(result.current.state.phase).toBe('completed');
  });
});
