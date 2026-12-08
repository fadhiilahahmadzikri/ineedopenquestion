import { QUESTION_SRT_CONFIG } from '@/shared/config';

export interface SrtCue {
  index: number;
  startSec: number;
  endSec: number;
  text: string;
}

export interface WhisperWord {
  word: string;
  start: number;
  end: number;
}

export interface WhisperSegment {
  start: number;
  end: number;
  text: string;
}

export interface WhisperVerbosePayload {
  text?: string;
  duration?: number;
  segments?: WhisperSegment[];
  words?: WhisperWord[];
}

export interface SrtBuildLimits {
  maxCueChars?: number;
  maxCueWords?: number;
}

function pad2(n: number): string {
  return String(Math.floor(n)).padStart(2, '0');
}

function pad3(n: number): string {
  return String(Math.floor(n)).padStart(3, '0');
}

export function formatSrtTimestamp(seconds: number): string {
  const safe = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalMs = Math.round(safe * 1000);
  const ms = totalMs % 1000;
  const totalSec = Math.floor(totalMs / 1000);
  const s = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const m = totalMin % 60;
  const h = Math.floor(totalMin / 60);
  return `${pad2(h)}:${pad2(m)}:${pad2(s)},${pad3(ms)}`;
}

function parseSrtTimestamp(raw: string): number | null {
  const match = raw.trim().match(/^(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})$/);
  if (!match) return null;
  const h = Number(match[1]);
  const m = Number(match[2]);
  const s = Number(match[3]);
  const ms = Number((match[4] ?? '0').padEnd(3, '0'));
  return h * 3600 + m * 60 + s + ms / 1000;
}

export function formatSrtCues(cues: readonly SrtCue[]): string {
  return cues
    .map((cue, idx) => {
      const start = formatSrtTimestamp(cue.startSec);
      const end = formatSrtTimestamp(Math.max(cue.startSec + 0.05, cue.endSec));
      return `${idx + 1}\n${start} --> ${end}\n${cue.text.trim()}`;
    })
    .join('\n\n');
}

export function parseSrtCues(srt: string): SrtCue[] {
  const normalized = srt.replace(/\r\n?/g, '\n').trim();
  if (!normalized) return [];

  const blocks = normalized.split(/\n{2,}/);
  const cues: SrtCue[] = [];

  for (const block of blocks) {
    const lines = block.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length < 2) continue;

    const timingIdx = lines[0]!.includes('-->') ? 0 : 1;
    const timingLine = lines[timingIdx];
    if (!timingLine) continue;

    const parts = timingLine.split('-->');
    if (parts.length !== 2) continue;

    const startSec = parseSrtTimestamp(parts[0]!);
    const endSec = parseSrtTimestamp(parts[1]!);
    if (startSec === null || endSec === null) continue;

    const text = lines.slice(timingIdx + 1).join(' ').replace(/\s+/g, ' ').trim();
    if (!text) continue;

    cues.push({
      index: cues.length + 1,
      startSec,
      endSec: Math.max(startSec, endSec),
      text,
    });
  }

  return cues;
}

export function findActiveSrtCue(cues: readonly SrtCue[], currentTimeSec: number): SrtCue | null {
  if (cues.length === 0) return null;
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i]!;
    const nextStart = cues[i + 1]?.startSec ?? Number.POSITIVE_INFINITY;
    const upperBound = Math.min(cue.endSec + 0.12, nextStart);
    if (currentTimeSec >= cue.startSec && currentTimeSec <= upperBound) {
      return cue;
    }
  }
  return null;
}

/**
 * Splits text into compact word-aligned chunks so at most ~3 lines fit inside the mascot bubble.
 */
export function splitTextIntoBubblePages(
  text: string,
  maxCharsPerPage: number = QUESTION_SRT_CONFIG.BUBBLE_PAGE_CHARS,
): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return [];

  const words = clean.split(' ');
  const pages: string[] = [];
  let current = '';

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (current && candidate.length > maxCharsPerPage) {
      pages.push(current);
      current = word;
    } else {
      current = candidate;
    }
  }

  if (current) pages.push(current);
  return pages;
}

export function buildSrtFromWhisperVerbose(
  payload: WhisperVerbosePayload,
  limits?: SrtBuildLimits,
): SrtCue[] {
  const maxChars = limits?.maxCueChars ?? QUESTION_SRT_CONFIG.MAX_CUE_CHARS;
  const maxWords = limits?.maxCueWords ?? QUESTION_SRT_CONFIG.MAX_CUE_WORDS;

  const words = (payload.words ?? [])
    .map((w) => ({
      word: w.word.trim(),
      start: Number.isFinite(w.start) ? Math.max(0, w.start) : 0,
      end: Number.isFinite(w.end) ? Math.max(w.start, w.end) : w.start,
    }))
    .filter((w) => w.word.length > 0);

  if (words.length > 0) {
    const cues: SrtCue[] = [];
    let chunk: WhisperWord[] = [];

    const flushChunk = () => {
      if (chunk.length === 0) return;
      const startSec = chunk[0]!.start;
      const endSec = Math.max(startSec + 0.25, chunk[chunk.length - 1]!.end);
      const text = chunk.map((w) => w.word).join(' ').replace(/\s+([,.;!?])/g, '$1').trim();
      if (text) {
        cues.push({ index: cues.length + 1, startSec, endSec, text });
      }
      chunk = [];
    };

    for (const w of words) {
      const prev = chunk[chunk.length - 1];
      const pauseGap = prev ? w.start - prev.end : 0;
      const nextText = [...chunk, w].map((x) => x.word).join(' ');

      if (
        chunk.length > 0 &&
        (pauseGap >= 0.55 || chunk.length >= maxWords || nextText.length > maxChars)
      ) {
        flushChunk();
      }

      chunk.push(w);
      if (/[.!?]$/.test(w.word)) {
        flushChunk();
      }
    }
    flushChunk();
    if (cues.length > 0) return cues;
  }

  const segments = (payload.segments ?? [])
    .map((s) => ({
      start: Math.max(0, Number.isFinite(s.start) ? s.start : 0),
      end: Math.max(s.start, Number.isFinite(s.end) ? s.end : s.start + 1),
      text: s.text.replace(/\s+/g, ' ').trim(),
    }))
    .filter((s) => s.text.length > 0);

  if (segments.length > 0) {
    const cues: SrtCue[] = [];
    for (const seg of segments) {
      const pages = splitTextIntoBubblePages(seg.text, maxChars);
      const totalChars = Math.max(1, pages.reduce((sum, p) => sum + p.length, 0));
      const span = Math.max(0.4, seg.end - seg.start);
      let cursor = seg.start;

      for (const page of pages) {
        const share = (page.length / totalChars) * span;
        const pageEnd = Math.min(seg.end, cursor + Math.max(0.3, share));
        cues.push({
          index: cues.length + 1,
          startSec: cursor,
          endSec: Math.max(cursor + 0.2, pageEnd),
          text: page,
        });
        cursor = pageEnd;
      }
    }
    return cues;
  }

  const fallback = payload.text?.replace(/\s+/g, ' ').trim();
  if (!fallback) return [];

  const pages = splitTextIntoBubblePages(fallback, maxChars);
  const totalDur = Math.max(pages.length * 1.5, payload.duration ?? pages.length * 2.2);
  const perPage = totalDur / pages.length;

  return pages.map((text, idx) => ({
    index: idx + 1,
    startSec: Number((idx * perPage).toFixed(3)),
    endSec: Number(((idx + 1) * perPage).toFixed(3)),
    text,
  }));
}
