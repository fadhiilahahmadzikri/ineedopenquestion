import { describe, expect, it } from 'vitest';
import { computeSpeechSpectrumBars } from './level-meter';

describe('computeSpeechSpectrumBars', () => {
  it('maps human speech frequencies (85 Hz - 4 kHz) across all 24 bars cleanly', () => {
    const fftSize = 2048;
    const sampleRate = 48000;
    const freqData = new Uint8Array(fftSize / 2).fill(0);

    // Silence settles smoothly near baseline
    const quietBars = computeSpeechSpectrumBars(freqData, sampleRate, fftSize, 0.001);
    expect(quietBars).toHaveLength(24);
    expect(quietBars.every((b) => b <= 0.1)).toBe(true);

    // Populate speech bins between ~150 Hz and ~3500 Hz (bins ~6 to ~150)
    for (let k = 6; k <= 150; k++) {
      freqData[k] = 175;
    }
    const voicedBars = computeSpeechSpectrumBars(freqData, sampleRate, fftSize, 0.08, quietBars);
    const activeBars = voicedBars.filter((b) => b > 0.3);
    expect(activeBars.length).toBeGreaterThanOrEqual(16);
  });
});
