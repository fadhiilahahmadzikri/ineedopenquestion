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

  it('pauses and resumes audio playback from the same Audio element without restarting from the start node', () => {
    const createdAudios: Array<{
      src: string;
      currentTime: number;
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
        prompt: 'Pertanyaan 1 audio',
        helper: '',
        promptAudioUrl: 'https://cdn.example.com/q1.mp3',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'p2',
      },
      {
        id: 'p2',
        type: 'open',
        prompt: 'Pertanyaan 2 diam',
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
    act(() => {
      createdAudios[0]!.onplaying?.();
    });
    expect(result.current.state.phase).toBe('playing_audio');

    createdAudios[0]!.currentTime = 4.25;
    act(() => {
      result.current.pauseFlowIt();
    });

    expect(createdAudios[0]!.pause).toHaveBeenCalledTimes(1);
    expect(createdAudios).toHaveLength(1);
    expect(result.current.state.phase).toBe('paused');
    expect(result.current.state.currentNodeId).toBe('p1');
    expect(result.current.isPaused).toBe(true);
    expect(result.current.isPlaying).toBe(false);
    expect(result.current.isActive).toBe(true);

    act(() => {
      result.current.resumeFlowIt();
    });

    expect(createdAudios).toHaveLength(1);
    expect(createdAudios[0]!.play).toHaveBeenCalledTimes(2);
    expect(createdAudios[0]!.currentTime).toBe(4.25);

    act(() => {
      createdAudios[0]!.onplaying?.();
    });
    expect(result.current.state.phase).toBe('playing_audio');
    expect(result.current.isPlaying).toBe(true);
    expect(result.current.isPaused).toBe(false);

    act(() => {
      createdAudios[0]!.onended?.();
    });
    expect(result.current.state.currentNodeId).toBe('p2');
    expect(result.current.state.phase).toBe('holding');

    act(() => {
      result.current.stopFlowIt();
    });
    expect(result.current.state.phase).toBe('idle');
    expect(result.current.state.currentNodeId).toBeNull();
    expect(result.current.isActive).toBe(false);
  });

  it('preserves remaining silent hold time across pause and resume and supports pausing during awaiting_branch', () => {
    const draft = createEmptyBuilderDraft();
    draft.startId = 'p1';
    draft.questions = [
      {
        id: 'p1',
        type: 'open',
        prompt: 'Diam 1',
        helper: '',
        promptAudioUrl: '',
        optional: false,
        maxAnswerSeconds: 60,
        next: 'p_bin',
      },
      {
        id: 'p_bin',
        type: 'binary',
        prompt: 'Cabang',
        helper: '',
        promptAudioUrl: '',
        positiveLabel: 'Ya',
        positiveNext: END_NODE_ID,
        negativeLabel: 'Tidak',
        negativeNext: END_NODE_ID,
      },
    ];

    const { result } = renderHook(() => useFlowchartFlowIt({ draft }));

    act(() => {
      result.current.startFlowIt();
    });
    expect(result.current.state.phase).toBe('holding');
    expect(result.current.state.currentNodeId).toBe('p1');

    act(() => {
      vi.advanceTimersByTime(FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS - 350);
      result.current.pauseFlowIt();
    });
    expect(result.current.state.phase).toBe('paused');
    expect(result.current.state.currentNodeId).toBe('p1');

    // Advancing timers while paused must NOT advance to p_bin
    act(() => {
      vi.advanceTimersByTime(FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS * 2);
    });
    expect(result.current.state.phase).toBe('paused');
    expect(result.current.state.currentNodeId).toBe('p1');

    act(() => {
      result.current.resumeFlowIt();
    });
    expect(result.current.state.phase).toBe('holding');

    // Only remaining ~350ms is needed to transition to p_bin
    act(() => {
      vi.advanceTimersByTime(350);
    });
    expect(result.current.state.currentNodeId).toBe('p_bin');

    act(() => {
      vi.advanceTimersByTime(FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS);
    });
    expect(result.current.state.phase).toBe('awaiting_branch');

    act(() => {
      result.current.pauseFlowIt();
    });
    expect(result.current.state.phase).toBe('paused');

    act(() => {
      result.current.resumeFlowIt();
    });
    expect(result.current.state.phase).toBe('awaiting_branch');

    act(() => {
      result.current.chooseBranch('p_bin', 'positive');
    });
    expect(result.current.state.currentNodeId).toBe(END_NODE_ID);
  });

  it('starts Flow It implicitly from an explicit mid-flow question ID without marking Mulai as visited', () => {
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
        next: 'p3',
      },
      {
        id: 'p3',
        type: 'open',
        prompt: 'Pertanyaan 3',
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
      result.current.startFlowIt('p2');
    });

    expect(result.current.isPlaying).toBe(true);
    expect(result.current.state.currentNodeId).toBe('p2');
    expect(result.current.state.visitedNodeIds.has('p2')).toBe(true);
    expect(result.current.state.visitedNodeIds.has('p1')).toBe(false);
    expect(result.current.state.visitedNodeIds.has('__start__')).toBe(false);
    expect(onFocusNode).toHaveBeenCalledWith('p2');

    act(() => {
      vi.advanceTimersByTime(FLOWCHART_SIMULATION_CONFIG.SILENT_STEP_HOLD_MS);
    });
    expect(result.current.state.currentNodeId).toBe('p3');
    expect(result.current.state.visitedNodeIds.has('p3')).toBe(true);

    act(() => {
      result.current.stopFlowIt();
      result.current.startFlowIt();
    });
    expect(result.current.state.currentNodeId).toBe('p1');
    expect(result.current.state.visitedNodeIds.has('__start__')).toBe(true);
  });

  it('transitions into inline morphing playing_media phase without rotation when question has promptMedia and advances on completeMediaStep', () => {
    const draft = createEmptyBuilderDraft();
    draft.startId = 'p1';
    draft.questions = [
      {
        id: 'p1',
        type: 'open',
        prompt: 'Bagaimana pendapatmu tentang video berikut?',
        helper: '',
        promptAudioUrl: '',
        promptMedia: {
          url: 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQr/view',
          orientation: 'landscape',
          autoRotate: true,
        },
        optional: false,
        maxAnswerSeconds: 60,
        next: 'p2',
      },
      {
        id: 'p2',
        type: 'open',
        prompt: 'Pertanyaan akhir',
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

    expect(result.current.state.phase).toBe('playing_media');
    expect(result.current.state.currentNodeId).toBe('p1');

    act(() => {
      result.current.pauseFlowIt();
    });
    expect(result.current.state.phase).toBe('paused');
    expect(result.current.state.pausedFromPhase).toBe('playing_media');

    act(() => {
      result.current.resumeFlowIt();
    });
    expect(result.current.state.phase).toBe('playing_media');

    act(() => {
      result.current.completeMediaStep('p1');
    });
    expect(result.current.state.currentNodeId).toBe('p2');
    expect(result.current.state.phase).toBe('holding');
  });
});
