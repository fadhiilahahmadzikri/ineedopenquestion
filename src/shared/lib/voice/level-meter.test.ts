import { describe, expect, it } from 'vitest';
import { SPECTRUM_BAR_COUNT, computeSpeechSpectrumBars } from './level-meter';

describe('computeSpeechSpectrumBars', () => {
  it('maps human speech frequencies (85 Hz - 4 kHz) cleanly and symmetrically', () => {
    const fftSize = 2048;
    const sampleRate = 48000;
    const freqData = new Uint8Array(fftSize / 2).fill(0);

    const quietBars = computeSpeechSpectrumBars(freqData, sampleRate, fftSize, 0.001);
    expect(quietBars).toHaveLength(SPECTRUM_BAR_COUNT);
    expect(quietBars.every((b) => b <= 0.1)).toBe(true);

    for (let k = 6; k <= 150; k++) {
      freqData[k] = 175;
    }
    const voicedBars = computeSpeechSpectrumBars(freqData, sampleRate, fftSize, 0.08, quietBars);
    const activeBars = voicedBars.filter((b) => b > 0.3);
    expect(activeBars.length).toBeGreaterThanOrEqual(16);
    expect(voicedBars[0]).toBe(voicedBars[SPECTRUM_BAR_COUNT - 1]);
  });

  it('amplifies soft raw microphone speech aggressively while staying symmetric', () => {
    const fftSize = 2048;
    const sampleRate = 48000;
    const freqData = new Uint8Array(fftSize / 2).fill(0);
    const quietBars = computeSpeechSpectrumBars(freqData, sampleRate, fftSize, 0.001);

    for (let k = 6; k <= 150; k++) {
      freqData[k] = 75;
    }
    const softRawBars = computeSpeechSpectrumBars(freqData, sampleRate, fftSize, 0.015, quietBars);
    const reactiveBars = softRawBars.filter((b) => b >= 0.45);
    expect(reactiveBars.length).toBeGreaterThanOrEqual(14);
    expect(softRawBars[0]).toBe(softRawBars[SPECTRUM_BAR_COUNT - 1]);
  });
});
