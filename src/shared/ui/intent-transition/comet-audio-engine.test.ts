import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CometPopWoodAudioEngine } from './comet-audio-engine';

interface MockAudioParam {
  value: number;
  setValueAtTime: ReturnType<typeof vi.fn>;
  linearRampToValueAtTime: ReturnType<typeof vi.fn>;
  exponentialRampToValueAtTime: ReturnType<typeof vi.fn>;
  setTargetAtTime: ReturnType<typeof vi.fn>;
  cancelScheduledValues: ReturnType<typeof vi.fn>;
}

function createMockAudioParam(initial = 0): MockAudioParam {
  return {
    value: initial,
    setValueAtTime: vi.fn(),
    linearRampToValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
    setTargetAtTime: vi.fn(),
    cancelScheduledValues: vi.fn(),
  };
}

function installMockAudioContext(initialState: AudioContextState = 'running') {
  const gainNodes: Array<{
    gain: MockAudioParam;
    connect: ReturnType<typeof vi.fn>;
    disconnect: ReturnType<typeof vi.fn>;
  }> = [];
  const oscillators: Array<{
    type: OscillatorType;
    frequency: MockAudioParam;
    connect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }> = [];
  const bufferSources: Array<{
    buffer: AudioBuffer | null;
    loop: boolean;
    connect: ReturnType<typeof vi.fn>;
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  }> = [];
  const filters: Array<{
    type: BiquadFilterType;
    Q: MockAudioParam;
    frequency: MockAudioParam;
    connect: ReturnType<typeof vi.fn>;
  }> = [];

  const resume = vi.fn(() => {
    return Promise.resolve().then(() => {
      instance.state = 'running';
    });
  });
  const close = vi.fn(async () => {
    instance.state = 'closed';
  });

  const instance = {
    state: initialState,
    currentTime: 10,
    sampleRate: 48000,
    destination: {},
    resume,
    close,
    createDynamicsCompressor: vi.fn(() => ({
      threshold: createMockAudioParam(),
      knee: createMockAudioParam(),
      ratio: createMockAudioParam(),
      attack: createMockAudioParam(),
      release: createMockAudioParam(),
      connect: vi.fn(),
    })),
    createGain: vi.fn(() => {
      const node = {
        gain: createMockAudioParam(1),
        connect: vi.fn(),
        disconnect: vi.fn(),
      };
      gainNodes.push(node);
      return node;
    }),
    createDelay: vi.fn(() => ({
      delayTime: createMockAudioParam(),
      connect: vi.fn(),
    })),
    createBiquadFilter: vi.fn(() => {
      const node = {
        type: 'lowpass' as BiquadFilterType,
        Q: createMockAudioParam(),
        frequency: createMockAudioParam(),
        connect: vi.fn(),
      };
      filters.push(node);
      return node;
    }),
    createOscillator: vi.fn(() => {
      const node = {
        type: 'sine' as OscillatorType,
        frequency: createMockAudioParam(),
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      oscillators.push(node);
      return node;
    }),
    createBuffer: vi.fn((channels: number, length: number, sampleRate: number) => ({
      numberOfChannels: channels,
      length,
      sampleRate,
      getChannelData: vi.fn(() => new Float32Array(length)),
    })),
    createBufferSource: vi.fn(() => {
      const node = {
        buffer: null as AudioBuffer | null,
        loop: false,
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      bufferSources.push(node);
      return node;
    }),
  };

  class MockAudioContext {
    constructor() {
      return instance as unknown as MockAudioContext;
    }
  }

  vi.stubGlobal('AudioContext', MockAudioContext);

  return {
    instance,
    gainNodes,
    oscillators,
    bufferSources,
    filters,
    resume,
    close,
  };
}

describe('CometPopWoodAudioEngine', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('degrades cleanly without throwing when AudioContext is unavailable', () => {
    vi.stubGlobal('AudioContext', undefined);
    vi.stubGlobal('webkitAudioContext', undefined);

    const engine = new CometPopWoodAudioEngine();
    expect(engine.unlock()).toBe(false);
    expect(() => {
      engine.beginTransition();
      engine.playButtonPop();
      engine.playCue('launch');
    }).not.toThrow();
  });

  it('lazily unlocks AudioContext, resumes suspended contexts, and isolates buses cleanly', async () => {
    const mock = installMockAudioContext('suspended');
    const engine = new CometPopWoodAudioEngine();

    expect(engine.unlock()).toBe(false);
    expect(mock.resume).toHaveBeenCalledTimes(1);
    expect(mock.instance.createBuffer).toHaveBeenCalledWith(1, Math.floor(48000 * 1.6), 48000);

    // 3 gain nodes created on init: master, airSend, initial transitionBus
    expect(mock.gainNodes).toHaveLength(3);
    const initialBus = mock.gainNodes[2];
    if (!initialBus) throw new Error('Expected initial transitionBus gain node');

    engine.beginTransition();
    expect(mock.gainNodes).toHaveLength(4);
    expect(initialBus.gain.cancelScheduledValues).toHaveBeenCalledWith(10);
    expect(initialBus.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(0.0001, 10.032);
    expect(initialBus.disconnect).not.toHaveBeenCalled();

    vi.advanceTimersByTime(60);
    expect(initialBus.disconnect).toHaveBeenCalledTimes(1);

    await Promise.resolve();
    expect(engine.unlock()).toBe(true);

    engine.dispose();
    expect(mock.close).toHaveBeenCalledTimes(1);
  });

  it('schedules all 6 Pop Wood choreography cues and stays silent when disabled', () => {
    const mock = installMockAudioContext('running');
    const engine = new CometPopWoodAudioEngine();
    expect(engine.unlock()).toBe(true);

    engine.playCue('launch');
    expect(mock.oscillators).toHaveLength(3);
    expect(mock.bufferSources).toHaveLength(1);

    engine.playCue('hover');
    expect(mock.oscillators).toHaveLength(7);

    engine.playCue('blink');
    expect(mock.oscillators).toHaveLength(8);

    engine.playCue('dip');
    expect(mock.oscillators).toHaveLength(9);

    engine.playCue('boost');
    expect(mock.oscillators).toHaveLength(16);
    expect(mock.bufferSources).toHaveLength(2);

    engine.playCue('reveal');
    expect(mock.oscillators).toHaveLength(22);
    expect(mock.bufferSources).toHaveLength(3);

    engine.playButtonPop();
    expect(mock.oscillators).toHaveLength(25);

    const oscCountBeforeMute = mock.oscillators.length;
    engine.setEnabled(false);
    const masterGain = mock.gainNodes[0];
    if (!masterGain) throw new Error('Expected master gain node');
    expect(masterGain.gain.setTargetAtTime).toHaveBeenCalledWith(0.0001, 10, 0.02);

    engine.playCue('launch');
    expect(mock.oscillators).toHaveLength(oscCountBeforeMute);

    engine.dispose();
  });
});
