import { describe, expect, it } from 'vitest';
import {
  buildMergedRegionTimeline,
  createPcmAudioTrack,
  excisePcmAudioRange,
  slicePcmAudioSegment,
} from './audio-trim-engine';

describe('audio-trim-engine', () => {
  it('slices target audio ranges accurately with anti-click fade boundaries', () => {
    const sampleRate = 16_000;
    const raw = new Float32Array(sampleRate * 3).fill(0.5);
    const track = createPcmAudioTrack([raw], sampleRate);

    const sliced = slicePcmAudioSegment(track, 0.5, 2.0);
    expect(sliced.durationSec).toBeCloseTo(1.5, 2);
    expect(Math.abs(sliced.channels[0]?.[0] ?? 1)).toBeLessThan(0.1);
    const lastIdx = sliced.channels[0]!.length - 1;
    expect(Math.abs(sliced.channels[0]?.[lastIdx] ?? 1)).toBeLessThan(0.1);
    const midIdx = Math.floor(lastIdx / 2);
    expect(sliced.channels[0]?.[midIdx]).toBeCloseTo(0.5, 2);
  });

  it('excises middle pauses seamlessly via excisePcmAudioRange', () => {
    const sampleRate = 16_000;
    const raw = new Float32Array(sampleRate * 2).fill(0.4);
    const track = createPcmAudioTrack([raw], sampleRate);

    const cut = excisePcmAudioRange(track, 0.5, 1.0);
    expect(cut.durationSec).toBeCloseTo(1.488, 2);
    for (const v of cut.channels[0]!) {
      expect(Number.isFinite(v)).toBe(true);
    }
  });

  it('merges multi-clip regions cleanly and caps gain at digital headroom ceiling', () => {
    const sampleRate = 16_000;
    const raw = new Float32Array(sampleRate * 4).fill(0.8);
    const track = createPcmAudioTrack([raw], sampleRate);

    const merged = buildMergedRegionTimeline(
      track,
      [
        { id: 'reg-1', startSec: 0.5, endSec: 1.5 },
        { id: 'reg-2', startSec: 2.5, endSec: 3.5 },
      ],
      { gainScale: 1.5, ceilingLinear: 0.95 },
    );

    expect(merged.durationSec).toBeCloseTo(2.0, 2);
    let maxAbs = 0;
    for (const sample of merged.channels[0]!) {
      if (Math.abs(sample) > maxAbs) maxAbs = Math.abs(sample);
    }
    expect(maxAbs).toBeLessThanOrEqual(0.951);
  });
});
