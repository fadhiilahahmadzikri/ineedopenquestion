import { describe, expect, it } from 'vitest';
import { computeFeasibilityEstimate, planAudioChunks } from './groq-planner';

describe('groq-planner (B1-B7 & I3 invariants)', () => {
  it('plans a single exact chunk for short audio with zero pad overflow', () => {
    const manifest = planAudioChunks({
      sourceSha256: 'abc123',
      durationMs: 42_500,
      silences: [],
      model: 'whisper-large-v3',
      language: 'id',
      paramsHash: 'p1',
    });

    expect(manifest.chunks).toEqual([
      {
        index: 0,
        coreStartMs: 0,
        coreEndMs: 42_500,
        extStartMs: 0,
        extEndMs: 42_500,
      },
    ]);
  });

  it('snaps chunk boundaries to the longest silence within +-20s and tiles [0, D) exactly (I3)', () => {
    const durationMs = 1_300_000;
    const manifest = planAudioChunks({
      sourceSha256: 'sha-long',
      durationMs,
      silences: [
        { startMs: 590_000, endMs: 590_600, durationMs: 600 },
        { startMs: 595_000, endMs: 596_600, durationMs: 1_600 },
        { startMs: 1_190_000, endMs: 1_191_000, durationMs: 1_000 },
      ],
      model: 'whisper-large-v3',
      language: 'id',
      paramsHash: 'params-v1',
      coreMs: 600_000,
      padMs: 10_000,
      minChunkMs: 60_000,
    });

    // Core 0 snapped to longest silence midpoint (595_800ms); tail chunk merged or separate >= 60s
    expect(manifest.chunks[0]?.coreStartMs).toBe(0);
    expect(manifest.chunks[0]?.coreEndMs).toBe(595_800);
    expect(manifest.chunks[0]?.extStartMs).toBe(0);
    expect(manifest.chunks[0]?.extEndMs).toBe(605_800);

    // Core windows tile [0, D) contiguously without gaps or overlaps
    for (let i = 0; i < manifest.chunks.length; i++) {
      const ch = manifest.chunks[i]!;
      expect(ch.coreEndMs - ch.coreStartMs).toBeGreaterThanOrEqual(60_000);
      if (i > 0) {
        expect(ch.coreStartMs).toBe(manifest.chunks[i - 1]!.coreEndMs);
      }
    }
    expect(manifest.chunks[manifest.chunks.length - 1]!.coreEndMs).toBe(durationMs);
    expect(manifest.chunks[manifest.chunks.length - 1]!.extEndMs).toBe(durationMs);

    // Determinism: identical inputs produce identical planHash
    const replay = planAudioChunks({
      sourceSha256: 'sha-long',
      durationMs,
      silences: [
        { startMs: 590_000, endMs: 590_600, durationMs: 600 },
        { startMs: 595_000, endMs: 596_600, durationMs: 1_600 },
        { startMs: 1_190_000, endMs: 1_191_000, durationMs: 1_000 },
      ],
      model: 'whisper-large-v3',
      language: 'id',
      paramsHash: 'params-v1',
      coreMs: 600_000,
      padMs: 10_000,
      minChunkMs: 60_000,
    });
    expect(replay.planHash).toBe(manifest.planHash);
  });

  it('merges a trailing tail shorter than minChunkMs into its predecessor (B6)', () => {
    const manifest = planAudioChunks({
      sourceSha256: 'sha-tail',
      durationMs: 640_000,
      silences: [],
      model: 'whisper-large-v3',
      language: 'id',
      paramsHash: 'p1',
      coreMs: 600_000,
      padMs: 10_000,
      minChunkMs: 60_000,
    });

    expect(manifest.chunks).toHaveLength(1);
    expect(manifest.chunks[0]?.coreEndMs).toBe(640_000);
  });

  it('computes honest hourly/daily feasibility from chunk windows (B7)', () => {
    const manifest = planAudioChunks({
      sourceSha256: 'sha-est',
      durationMs: 9_000_000,
      silences: [],
      model: 'whisper-large-v3',
      language: 'id',
      paramsHash: 'p1',
    });
    const est = computeFeasibilityEstimate({
      manifest,
      ashEffective: 6120,
      asdEffective: 24480,
    });

    expect(est.chunkCount).toBe(manifest.chunks.length);
    expect(est.estimatedBilledSec).toBeGreaterThan(9_000);
    expect(est.fitsHourlyWindow).toBe(false);
    expect(est.fitsDailyWindow).toBe(true);
    expect(est.estimatedHourlyWindows).toBe(2);
  });
});
