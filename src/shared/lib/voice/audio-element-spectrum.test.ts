import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  attachAudioElementAnalyser,
  resetSharedMediaAudioContext,
  resumeSharedMediaAudioContext,
} from './audio-element-spectrum';

describe('audio-element-spectrum', () => {
  let ctxState: AudioContextState = 'suspended';
  let ctxConstructorSpy = vi.fn();
  let createMediaElementSourceSpy = vi.fn();

  beforeEach(() => {
    resetSharedMediaAudioContext();
    ctxState = 'suspended';
    ctxConstructorSpy = vi.fn();
    createMediaElementSourceSpy = vi.fn(() => ({ connect: vi.fn() }));

    class MockAudioContext {
      get state() {
        return ctxState;
      }
      resume = vi.fn(async () => {
        ctxState = 'running';
      });
      createAnalyser = vi.fn(() => ({
        fftSize: 512,
        frequencyBinCount: 256,
        smoothingTimeConstant: 0.72,
        connect: vi.fn(),
        getByteFrequencyData: vi.fn(),
      }));
      createMediaElementSource = createMediaElementSourceSpy;
      destination = {} as AudioDestinationNode;

      constructor() {
        ctxConstructorSpy();
      }
    }

    vi.stubGlobal('AudioContext', MockAudioContext);
  });

  afterEach(() => {
    resetSharedMediaAudioContext();
    vi.unstubAllGlobals();
  });

  it('never calls createMediaElementSource while AudioContext is suspended and reuses one singleton once running', async () => {
    const audioEl1 = document.createElement('audio');
    audioEl1.src = '/api/media/question-audio?slug=demo&questionId=q1';
    const audioEl2 = document.createElement('audio');
    audioEl2.src = '/api/media/question-audio?slug=demo&questionId=q2';

    expect(attachAudioElementAnalyser(audioEl1)).toBeNull();
    expect(createMediaElementSourceSpy).not.toHaveBeenCalled();

    const stateAfterResume = await resumeSharedMediaAudioContext();
    expect(stateAfterResume).toBe('running');

    const graph1 = attachAudioElementAnalyser(audioEl1);
    const graph2 = attachAudioElementAnalyser(audioEl2);
    expect(graph1).not.toBeNull();
    expect(graph2).not.toBeNull();
    expect(graph1?.ctx).toBe(graph2?.ctx);
    expect(ctxConstructorSpy).toHaveBeenCalledTimes(1);
    expect(createMediaElementSourceSpy).toHaveBeenCalledTimes(2);
  });

  it('refuses untainted cross-origin media elements so audio never plays silently', async () => {
    ctxState = 'running';
    const crossAudio = document.createElement('audio');
    crossAudio.src = 'https://third-party-cdn.example.com/audio.mp3';

    expect(attachAudioElementAnalyser(crossAudio)).toBeNull();
    expect(createMediaElementSourceSpy).not.toHaveBeenCalled();
  });
});
