import { describe, expect, it } from 'vitest';
import {
  computeShadedGapIntervals,
  createFullViewport,
  estimateAudioOutputBytes,
  panViewportBySec,
  sampleTrackWindowEnvelope,
  zoomViewportAroundAnchor,
} from './waveform-zoom-codec';

describe('waveform-zoom-codec', () => {
  it('zooms around anchor ratio, clamps pan bounds, and computes shaded gaps', () => {
    const full = createFullViewport(10);
    const zoomed = zoomViewportAroundAnchor(full, 2, 0.5, 10);
    expect(zoomed.zoom).toBeCloseTo(2, 1);
    expect(zoomed.viewStartSec).toBeCloseTo(2.5, 1);
    expect(zoomed.viewEndSec).toBeCloseTo(7.5, 1);

    const panned = panViewportBySec(zoomed, 10, 10);
    expect(panned.viewEndSec).toBeCloseTo(10, 2);
    expect(panned.viewStartSec).toBeCloseTo(5, 2);

    const gaps = computeShadedGapIntervals([{ id: 'reg-1', startSec: 2, endSec: 6 }], 0, 10);
    expect(gaps).toEqual([
      { startSec: 0, endSec: 2 },
      { startSec: 6, endSec: 10 },
    ]);
  });

  it('samples window min/max envelopes and estimates bytes for MP3, WAV, and FLAC', () => {
    const pcm = new Float32Array(16_000).map((_, i) => Math.sin((2 * Math.PI * 220 * i) / 16_000) * 0.7);
    const envelope = sampleTrackWindowEnvelope([pcm], 1.0, 0.25, 0.75, 20);
    expect(envelope).toHaveLength(20);
    expect(envelope[0]!.max).toBeGreaterThan(0.3);
    expect(envelope[0]!.min).toBeLessThan(-0.3);

    const mp3Bytes = estimateAudioOutputBytes({ format: 'mp3', durationSec: 10, bitrateKbps: 128 });
    const wavBytes = estimateAudioOutputBytes({ format: 'wav', durationSec: 10, sampleRate: 44_100, channelCount: 1 });
    const flacBytes = estimateAudioOutputBytes({ format: 'flac', durationSec: 10, sampleRate: 44_100, channelCount: 1 });
    expect(mp3Bytes).toBeGreaterThan(150_000);
    expect(wavBytes).toBeGreaterThan(flacBytes);
    expect(flacBytes).toBeGreaterThan(mp3Bytes);
  });
});
