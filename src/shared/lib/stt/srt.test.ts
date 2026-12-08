import { describe, expect, it } from 'vitest';
import {
  buildSrtFromWhisperVerbose,
  findActiveSrtCue,
  formatSrtCues,
  formatSrtTimestamp,
  parseSrtCues,
  splitTextIntoBubblePages,
} from './srt';

describe('SRT core engine', () => {
  it('formats and parses timestamps cleanly across round-trip cues', () => {
    expect(formatSrtTimestamp(0)).toBe('00:00:00,000');
    expect(formatSrtTimestamp(65.432)).toBe('00:01:05,432');

    const raw = formatSrtCues([
      { index: 1, startSec: 0, endSec: 1.85, text: 'Halo, nama kamu siapa?' },
      { index: 2, startSec: 2.1, endSec: 4.5, text: 'Ceritakan pekerjaan kamu saat ini.' },
    ]);

    const parsed = parseSrtCues(raw);
    expect(parsed).toEqual([
      { index: 1, startSec: 0, endSec: 1.85, text: 'Halo, nama kamu siapa?' },
      { index: 2, startSec: 2.1, endSec: 4.5, text: 'Ceritakan pekerjaan kamu saat ini.' },
    ]);
  });

  it('builds word-timed cues respecting maxCueWords and pause gaps', () => {
    const cues = buildSrtFromWhisperVerbose(
      {
        words: [
          { word: 'Halo,', start: 0.0, end: 0.4 },
          { word: 'nama', start: 0.45, end: 0.7 },
          { word: 'kamu', start: 0.75, end: 1.0 },
          { word: 'siapa?', start: 1.05, end: 1.4 },
          { word: 'Ceritakan', start: 2.3, end: 2.8 },
          { word: 'secara', start: 2.85, end: 3.1 },
          { word: 'singkat', start: 3.15, end: 3.5 },
          { word: 'saja.', start: 3.55, end: 3.9 },
        ],
      },
      { maxCueChars: 40, maxCueWords: 5 },
    );

    expect(cues).toHaveLength(2);
    expect(cues[0]?.text).toBe('Halo, nama kamu siapa?');
    expect(cues[1]?.text).toBe('Ceritakan secara singkat saja.');
    expect(cues[0]?.startSec).toBe(0);
    expect(cues[1]?.startSec).toBe(2.3);
  });

  it('falls back to segments and splits long segments into bounded chunks', () => {
    const cues = buildSrtFromWhisperVerbose(
      {
        segments: [
          {
            start: 0,
            end: 6,
            text: 'Ceritakan pengalaman Anda saat mencari informasi klinik kecantikan di internet bersama keluarga.',
          },
        ],
      },
      { maxCueChars: 44 },
    );

    expect(cues.length).toBeGreaterThan(1);
    for (const cue of cues) {
      expect(cue.text.length).toBeLessThanOrEqual(44);
    }
    expect(cues[0]?.startSec).toBe(0);
    expect(cues[cues.length - 1]?.endSec).toBeCloseTo(6, 2);
  });

  it('finds the exact active cue without adjacent cue lag', () => {
    const cues = [
      { index: 1, startSec: 0, endSec: 1.2, text: 'Pertama' },
      { index: 2, startSec: 1.2, endSec: 2.5, text: 'Kedua' },
      { index: 3, startSec: 3.1, endSec: 4.0, text: 'Ketiga' },
    ];

    expect(findActiveSrtCue(cues, 0.5)?.text).toBe('Pertama');
    expect(findActiveSrtCue(cues, 1.25)?.text).toBe('Kedua');
    expect(findActiveSrtCue(cues, 2.8)).toBeNull();
    expect(findActiveSrtCue(cues, 3.5)?.text).toBe('Ketiga');
  });

  it('splits long bubble strings into <= maxCharsPerPage word-aligned pages', () => {
    const longText =
      'Ceritakan pengalaman Anda ketika mencoba mencari layanan klinik di internet menggunakan ponsel.';
    const pages = splitTextIntoBubblePages(longText, 36);

    expect(pages.length).toBeGreaterThan(2);
    for (const page of pages) {
      expect(page.length).toBeLessThanOrEqual(36);
    }
    expect(pages.join(' ')).toBe(longText);
  });
});
