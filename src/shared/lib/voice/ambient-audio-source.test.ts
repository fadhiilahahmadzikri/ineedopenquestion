import { describe, expect, it, vi } from 'vitest';
import {
  AmbientAudioSource,
  FLUID_AMBIENT_LOBES,
  sampleAnalyserVoiceBands,
  sampleIdleFluidBands,
} from './ambient-audio-source';

describe('ambient-audio-source', () => {
  it('produces calm rolling idle silhouette when inactive and scales FFT energy by sensitivity', () => {
    const out = new Float32Array(FLUID_AMBIENT_LOBES);
    const outLater = new Float32Array(FLUID_AMBIENT_LOBES);
    const idleEnergy = sampleIdleFluidBands(FLUID_AMBIENT_LOBES, 1.2, out);
    sampleIdleFluidBands(FLUID_AMBIENT_LOBES, 2.8, outLater);

    expect(idleEnergy).toBeGreaterThan(0.05);
    expect(idleEnergy).toBeLessThan(0.6);
    expect(Array.from(out).some((v, idx) => Math.abs(v - (outLater[idx] ?? 0)) > 0.03)).toBe(true);

    const freqData = new Uint8Array(128).fill(0);
    for (let k = 2; k <= 30; k++) {
      freqData[k] = 110;
    }

    const lowOut = new Float32Array(FLUID_AMBIENT_LOBES);
    const highOut = new Float32Array(FLUID_AMBIENT_LOBES);
    const lowE = sampleAnalyserVoiceBands(freqData, FLUID_AMBIENT_LOBES, 0.7, lowOut);
    const highE = sampleAnalyserVoiceBands(freqData, FLUID_AMBIENT_LOBES, 1.8, highOut);

    expect(highE).toBeGreaterThan(lowE);
    expect(Array.from(highOut).every((v) => v > 0.3 && v <= 1)).toBe(true);

    const speechFreqData = new Uint8Array(128).fill(0);
    for (let k = 2; k <= 8; k++) {
      speechFreqData[k] = 200;
    }
    const speechOut = new Float32Array(FLUID_AMBIENT_LOBES);
    sampleAnalyserVoiceBands(speechFreqData, FLUID_AMBIENT_LOBES, 2.35, speechOut);
    const centerIdx = Math.floor(FLUID_AMBIENT_LOBES / 2);
    expect(speechOut[centerIdx]!).toBeGreaterThan(speechOut[0]!);
  });

  it('prevents stale clear() calls from disconnecting a newer analyser', () => {
    const source = new AmbientAudioSource();
    const fakeCtx = { state: 'running' } as AudioContext;
    const analyserA = { fftSize: 256, smoothingTimeConstant: 0.8, frequencyBinCount: 128 } as AnalyserNode;
    const analyserB = { fftSize: 256, smoothingTimeConstant: 0.8, frequencyBinCount: 128 } as AnalyserNode;

    source.setActive(fakeCtx, analyserA);
    expect(source.isActive()).toBe(true);

    source.setActive(fakeCtx, analyserB);
    source.clear(analyserA);
    expect(source.isActive()).toBe(true);

    source.clear(analyserB);
    expect(source.isActive()).toBe(false);
  });

  it('falls back to idle breathing and calls resume when AudioContext is suspended', () => {
    const source = new AmbientAudioSource();
    const resume = vi.fn().mockResolvedValue(undefined);
    const fakeCtx = { state: 'suspended', resume } as unknown as AudioContext;
    const getByteFrequencyData = vi.fn();
    const analyser = {
      fftSize: 256,
      smoothingTimeConstant: 0.8,
      frequencyBinCount: 128,
      getByteFrequencyData,
    } as unknown as AnalyserNode;

    source.setActive(fakeCtx, analyser);
    const frame = source.sample(FLUID_AMBIENT_LOBES, 0.5);

    expect(resume).toHaveBeenCalledTimes(1);
    expect(getByteFrequencyData).not.toHaveBeenCalled();
    expect(frame.active).toBe(false);
    expect(frame.energy).toBeGreaterThan(0.05);
  });
});
