import { describe, expect, it } from 'vitest';
import { planAudioChunks } from './groq-planner';
import { normalizeAndFilterChunk, reconcileChunksToIr } from './groq-reconcile';
import type { RawGroqChunkRecord } from './groq-types';
import { buildCuesFromIr, formatPlainTextFromIr, formatSrtFromMsCues, formatVttFromMsCues } from './srt';

describe('groq-reconcile & multi-preset IR renderer (T2, T4, T5 & I1-I6)', () => {
  it('filters silence hallucinations per D8 and ignores low-quality noise (T5)', () => {
    const chunk: RawGroqChunkRecord = {
      chunkIndex: 0,
      extStartMs: 0,
      extEndMs: 30_000,
      payload: {
        duration: 30,
        segments: [
          {
            id: 0,
            start: 0.5,
            end: 4.0,
            text: 'Terima kasih sudah menonton.',
            avg_logprob: -1.45,
            compression_ratio: 1.2,
            no_speech_prob: 0.88,
          },
          {
            id: 1,
            start: 10.0,
            end: 13.0,
            text: 'Halo apa kabar?',
            avg_logprob: -0.25,
            compression_ratio: 1.1,
            no_speech_prob: 0.05,
          },
        ],
        words: [
          { word: 'Terima', start: 0.6, end: 1.0 },
          { word: 'kasih', start: 1.1, end: 1.5 },
          { word: 'Halo', start: 10.1, end: 10.6 },
          { word: 'apa', start: 10.7, end: 11.0 },
          { word: 'kabar', start: 11.1, end: 11.8 },
        ],
      },
    };

    const norm = normalizeAndFilterChunk(chunk);
    expect(norm.segments[0]?.dropped).toBe(true);
    expect(norm.segments[1]?.dropped).toBe(false);
    // Word punctuation re-attached from active segment (§7.3) and phantom dropped
    expect(norm.words.map((w) => w.text)).toEqual(['Halo', 'apa', 'kabar?']);
    expect(norm.words[0]?.startMs).toBe(10_100);
  });

  it('reconciles overlapping chunks via common-gap cut, prevents seam duplicates (I5), and emits I1-I6 cues (T2, T4)', () => {
    const manifest = planAudioChunks({
      sourceSha256: 'sha-seam',
      durationMs: 120_000,
      silences: [{ startMs: 59_700, endMs: 60_300, durationMs: 600 }],
      model: 'whisper-large-v3',
      language: 'id',
      paramsHash: 'p1',
      coreMs: 60_000,
      padMs: 10_000,
      minChunkMs: 30_000,
    });

    const chunk0: RawGroqChunkRecord = {
      chunkIndex: 0,
      extStartMs: manifest.chunks[0]!.extStartMs,
      extEndMs: manifest.chunks[0]!.extEndMs,
      payload: {
        segments: [
          { id: 0, start: 1.0, end: 58.0, text: 'kalimat pertama selesai.', avg_logprob: -0.2, no_speech_prob: 0.02 },
          { id: 1, start: 61.5, end: 64.0, text: 'kalimat kedua lanjut lagi', avg_logprob: -0.2, no_speech_prob: 0.02 },
        ],
        words: [
          { word: 'kalimat', start: 56.0, end: 56.5 },
          { word: 'pertama', start: 56.6, end: 57.1 },
          { word: 'selesai.', start: 57.2, end: 57.9 },
          { word: 'kalimat', start: 61.5, end: 62.0 },
          { word: 'kedua', start: 62.1, end: 62.6 },
          { word: 'lanjut', start: 62.7, end: 63.2 },
          { word: 'lagi', start: 63.3, end: 63.8 },
        ],
      },
    };

    const chunk1ExtStart = manifest.chunks[1]!.extStartMs; // 50_000
    const chunk1: RawGroqChunkRecord = {
      chunkIndex: 1,
      extStartMs: chunk1ExtStart,
      extEndMs: manifest.chunks[1]!.extEndMs,
      payload: {
        segments: [
          { id: 0, start: 6.0, end: 8.1, text: 'kalimat pertama selesai.', avg_logprob: -0.2, no_speech_prob: 0.02 },
          { id: 1, start: 11.4, end: 15.0, text: 'kalimat kedua lanjut lagi.', avg_logprob: -0.2, no_speech_prob: 0.02 },
        ],
        words: [
          { word: 'kalimat', start: 6.0, end: 6.5 },
          { word: 'pertama', start: 6.6, end: 7.1 },
          { word: 'selesai.', start: 7.2, end: 7.9 },
          { word: 'kalimat', start: 11.4, end: 11.9 },
          { word: 'kedua', start: 12.0, end: 12.5 },
          { word: 'lanjut', start: 12.6, end: 13.1 },
          { word: 'lagi.', start: 13.2, end: 13.9 },
        ],
      },
    };

    const ir = reconcileChunksToIr(manifest, [chunk0, chunk1]);
    expect(ir.seams[0]?.method).toBe('common-gap');
    expect(ir.seams[0]?.degraded).toBe(false);
    expect(ir.words.map((w) => w.text)).toEqual([
      'kalimat',
      'pertama',
      'selesai.',
      'kalimat',
      'kedua',
      'lanjut',
      'lagi.',
    ]);

    const cues = buildCuesFromIr(ir, 'standard_subtitle');
    expect(cues).toHaveLength(2);
    for (let i = 1; i < cues.length; i++) {
      expect(cues[i]!.startMs - cues[i - 1]!.endMs).toBeGreaterThanOrEqual(80);
    }

    const srt = formatSrtFromMsCues(cues);
    expect(srt).toMatch(/00:00:56,000 --> 00:00:57,/);
    expect(srt.endsWith('\n')).toBe(true);
    expect(formatVttFromMsCues(cues)).toContain('WEBVTT');
    expect(formatPlainTextFromIr(ir)).toContain('kalimat pertama selesai.');

    // Determinism I6: rebuilding yields byte-identical output
    expect(formatSrtFromMsCues(buildCuesFromIr(ir, 'standard_subtitle'))).toBe(srt);
  });

  it('strips >=3-word seam duplicates even when seam falls inside speech (T4 stress)', () => {
    const manifest = planAudioChunks({
      sourceSha256: 'sha-dup',
      durationMs: 120_000,
      silences: [],
      model: 'whisper-large-v3',
      language: 'id',
      paramsHash: 'p1',
      coreMs: 60_000,
      padMs: 10_000,
      minChunkMs: 30_000,
    });

    const chunk0: RawGroqChunkRecord = {
      chunkIndex: 0,
      extStartMs: 0,
      extEndMs: 70_000,
      payload: {
        segments: [{ id: 0, start: 57, end: 60, text: 'satu dua tiga empat' }],
        words: [
          { word: 'satu', start: 57.5, end: 58.0 },
          { word: 'dua', start: 58.1, end: 58.5 },
          { word: 'tiga', start: 58.6, end: 59.0 },
          { word: 'empat', start: 59.1, end: 59.6 },
        ],
      },
    };
    const chunk1: RawGroqChunkRecord = {
      chunkIndex: 1,
      extStartMs: 50_000,
      extEndMs: 120_000,
      payload: {
        segments: [{ id: 0, start: 10, end: 15, text: 'dua tiga empat lima' }],
        words: [
          { word: 'dua', start: 10.1, end: 10.5 },
          { word: 'tiga', start: 10.6, end: 11.0 },
          { word: 'empat', start: 11.1, end: 11.5 },
          { word: 'lima', start: 11.6, end: 12.1 },
        ],
      },
    };

    const ir = reconcileChunksToIr(manifest, [chunk0, chunk1]);
    expect(ir.words.map((w) => w.text)).toEqual(['satu', 'dua', 'tiga', 'empat', 'lima']);
  });
});
