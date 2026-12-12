import { describe, expect, it } from 'vitest';
import {
  SpectralEnergySpeechDetector,
  computeSpeechBoundsFromFrameScores,
  detectSpeechTrimBoundsWithVad,
  resampleMonoPcm,
} from './vad-detector';

function buildSyntheticSpeechClip(sampleRate: number): Float32Array {
  const totalSec = 4.5;
  const totalSamples = Math.round(totalSec * sampleRate);
  const pcm = new Float32Array(totalSamples);

  // Brief 5 ms click impulse at 0.30s in leading silence that must be ignored.
  const clickIdx = Math.round(0.3 * sampleRate);
  for (let i = 0; i < Math.round(0.005 * sampleRate); i++) {
    pcm[clickIdx + i] = 0.25;
  }

  // Simulated vocal speech envelope between 1.50s and 2.70s (formant sum 600 Hz + 1400 Hz).
  const speechStart = Math.round(1.5 * sampleRate);
  const speechEnd = Math.round(2.7 * sampleRate);
  for (let i = speechStart; i < speechEnd; i++) {
    const t = i / sampleRate;
    pcm[i] = 0.35 * Math.sin(2 * Math.PI * 600 * t) + 0.2 * Math.sin(2 * Math.PI * 1400 * t);
  }

  return pcm;
}

describe('vad-detector multi-engine speech bounds detection', () => {
  it('resamples mono PCM signals cleanly across standard audio rates', () => {
    const input = new Float32Array(4800);
    for (let i = 0; i < input.length; i++) input[i] = Math.sin(i * 0.05);

    const out16k = resampleMonoPcm(input, 48_000, 16_000);
    expect(out16k.length).toBe(1600);
  });

  it('aggregates frame probability hysteresis cleanly with pre-roll and post-roll padding', () => {
    // 100 frames at 32ms/frame = 3.2s; speech from frame 30 (0.96s) to 60 (1.952s)
    const scores = new Float32Array(100).fill(0.02);
    scores[8] = 0.85; // 32ms isolated glitch (< minSpeechMs 96ms -> must discard)
    for (let i = 30; i <= 60; i++) {
      scores[i] = 0.92;
    }

    const res = computeSpeechBoundsFromFrameScores(scores, {
      engineUsed: 'silero-vad-v5',
      frameStepSec: 0.032,
      totalDurationSec: 3.2,
      positiveThreshold: 0.45,
      negativeThreshold: 0.3,
      minSpeechMs: 96,
      redemptionMs: 220,
      preRollMs: 55,
      postRollMs: 110,
    });

    expect(res.hasSpeech).toBe(true);
    expect(res.speechSegments).toHaveLength(1);
    expect(res.trimStartSec).toBeCloseTo(0.96 - 0.055, 2);
    expect(res.trimEndSec).toBeCloseTo(61 * 0.032 + 0.11, 2);
  });

  it('trims leading and trailing dead air via SpectralEnergySpeechDetector while ignoring short impulse clicks', async () => {
    const sampleRate = 16_000;
    const pcm = buildSyntheticSpeechClip(sampleRate);
    const detector = new SpectralEnergySpeechDetector();

    const res = await detector.detect(pcm, sampleRate);
    expect(res.engineUsed).toBe('spectral-goertzel');
    expect(res.hasSpeech).toBe(true);
    expect(res.trimStartSec).toBeGreaterThan(1.35);
    expect(res.trimStartSec).toBeLessThan(1.52);
    expect(res.trimEndSec).toBeGreaterThan(2.68);
    expect(res.trimEndSec).toBeLessThan(2.88);
  });

  it('falls back smoothly from auto engine to spectral-goertzel when Silero WASM is unavailable', async () => {
    const sampleRate = 16_000;
    const silence = new Float32Array(sampleRate); // 1 second complete silence

    const res = await detectSpeechTrimBoundsWithVad({
      monoPcm: silence,
      sampleRate,
      engine: 'auto',
    });

    expect(res.engineUsed).toBe('spectral-goertzel');
    expect(res.hasSpeech).toBe(false);
    expect(res.trimStartSec).toBe(0);
    expect(res.trimEndSec).toBeCloseTo(1, 2);
  });
});
