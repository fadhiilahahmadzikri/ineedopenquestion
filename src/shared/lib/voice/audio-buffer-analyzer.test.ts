import { describe, expect, it } from 'vitest';
import { extractWaveformPeaks } from './audio-buffer-analyzer';

function createMockAudioBuffer(samples: Float32Array<ArrayBuffer>) {
  return {
    numberOfChannels: 1,
    length: samples.length,
    getChannelData: () => samples,
  };
}

describe('extractWaveformPeaks', () => {
  it('returns flat floor bars when recording is silent without fabricating peaks', () => {
    const silent = new Float32Array(new ArrayBuffer(400 * Float32Array.BYTES_PER_ELEMENT));
    const peaks = extractWaveformPeaks(createMockAudioBuffer(silent), 20);

    expect(peaks).toHaveLength(20);
    expect(peaks.every((p) => p === 0.14)).toBe(true);
  });

  it('tracks genuine quiet-vs-loud energy envelopes across audio slices', () => {
    const signal = new Float32Array(new ArrayBuffer(400 * Float32Array.BYTES_PER_ELEMENT));
    for (let i = 0; i < 100; i++) signal[i] = 0.02;
    for (let i = 100; i < 200; i++) signal[i] = 0.8;
    for (let i = 200; i < 300; i++) signal[i] = 0.0;
    for (let i = 300; i < 400; i++) signal[i] = 0.2;

    const peaks = extractWaveformPeaks(createMockAudioBuffer(signal), 4);

    expect(peaks).toHaveLength(4);
    expect(peaks[1]).toBe(1);
    expect(peaks[2]).toBe(0.14);
    expect(peaks[3]!).toBeGreaterThan(peaks[0]!);
    expect(peaks[1]!).toBeGreaterThan(peaks[3]!);
  });
});
