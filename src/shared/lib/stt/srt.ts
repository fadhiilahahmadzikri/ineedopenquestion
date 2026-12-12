import { GROQ_PIPELINE_CONFIG, QUESTION_SRT_CONFIG } from '@/shared/config';
import type { CanonicalTranscriptIr, Ms, RenderCueMs, SrtRenderPreset, TimedSrtWord } from './groq-types';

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
  id?: number;
  seek?: number;
  start: number;
  end: number;
  text: string;
  avg_logprob?: number;
  compression_ratio?: number;
  no_speech_prob?: number;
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

const pad2 = (n: number): string => String(Math.floor(n)).padStart(2, '0');
const pad3 = (n: number): string => String(Math.floor(n)).padStart(3, '0');

export function formatSrtTimestampFromMs(ms: Ms, separator: ',' | '.' = ','): string {
  const safeMs = Math.max(0, Math.round(Number.isFinite(ms) ? ms : 0));
  const millis = safeMs % 1000;
  const totalSec = Math.floor(safeMs / 1000);
  const s = totalSec % 60;
  const totalMin = Math.floor(totalSec / 60);
  const m = totalMin % 60;
  const h = Math.floor(totalMin / 60);
  return `${pad2(h)}:${pad2(m)}:${pad2(s)}${separator}${pad3(millis)}`;
}

export function formatSrtTimestamp(seconds: number): string {
  return formatSrtTimestampFromMs(Math.round((Number.isFinite(seconds) ? seconds : 0) * 1000), ',');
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

/**
 * Collapses parsed SRT subtitle cues into normalized single-paragraph plain text
 * suitable for comparing against or replacing a question prompt.
 */
export function extractPlainTextFromSrt(srt: string): string {
  return parseSrtCues(srt)
    .map((cue) => cue.text.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join(' ')
    .replace(/\s+/g, ' ')
    .trim();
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

function wrapIntoMaxLines(text: string, maxLines: number, maxCharsPerLine: number): string[] {
  const words = text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return [];
  if (maxLines <= 1) return [words.join(' ')];

  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const candidate = cur ? `${cur} ${w}` : w;
    if (cur && candidate.length > maxCharsPerLine && lines.length + 1 < maxLines) {
      lines.push(cur);
      cur = w;
    } else {
      cur = candidate;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/**
 * Deterministically builds subtitle cues from CanonicalTranscriptIr on the integer-ms global timeline,
 * enforcing Blueprint F2/F3 constraints and invariants I1-I6.
 */
export function buildCuesFromIr(
  ir: CanonicalTranscriptIr,
  presetName: SrtRenderPreset = 'mascot_bubble',
): RenderCueMs[] {
  const preset = GROQ_PIPELINE_CONFIG.RENDER_PRESETS[presetName];
  const words = ir.words;
  if (words.length === 0) return [];

  const rawGroups: Array<{
    startMs: Ms;
    endMs: Ms;
    words: TimedSrtWord[];
  }> = [];

  let currentGroup: typeof words = [];
  const flush = () => {
    if (currentGroup.length === 0) return;
    const startMs = Math.max(0, currentGroup[0]!.startMs);
    const endMs = Math.max(startMs + 80, currentGroup[currentGroup.length - 1]!.endMs);
    rawGroups.push({
      startMs,
      endMs,
      words: currentGroup.map((w) => ({
        text: w.text,
        startSec: Number((w.startMs / 1000).toFixed(3)),
        endSec: Number((w.endMs / 1000).toFixed(3)),
      })),
    });
    currentGroup = [];
  };

  for (const w of words) {
    const prev = currentGroup[currentGroup.length - 1];
    const pauseMs = prev ? w.startMs - prev.endMs : 0;
    const nextText = [...currentGroup, w].map((x) => x.text).join(' ');
    const spanMs = currentGroup.length > 0 ? w.endMs - currentGroup[0]!.startMs : 0;
    const prevEndedClause = prev ? /[,;:]$/.test(prev.text) : false;

    if (
      currentGroup.length > 0 &&
      (pauseMs >= 320 ||
        spanMs > preset.maxDurMs ||
        nextText.length > preset.maxCharsPerCue ||
        (prevEndedClause && nextText.length > Math.floor(preset.maxCharsPerCue * 0.65)))
    ) {
      flush();
    }

    currentGroup.push(w);
    if (/[.!?]$/.test(w.text)) {
      flush();
    }
  }
  flush();

  const maxTimelineEnd = ir.durationMs > 0 ? ir.durationMs + 200 : Number.POSITIVE_INFINITY;
  const result: RenderCueMs[] = [];

  for (let i = 0; i < rawGroups.length; i++) {
    const grp = rawGroups[i]!;
    const text = grp.words.map((w) => w.text).join(' ').replace(/\s+([,.;!?])/g, '$1').trim();
    if (!text) continue;

    const lines = wrapIntoMaxLines(text, preset.maxLines, preset.maxCharsPerLine);
    const nextStartMs = rawGroups[i + 1]?.startMs ?? Number.POSITIVE_INFINITY;
    const desiredForCps = Math.ceil((text.length / preset.maxCps) * 1000);
    const minTargetDur = Math.min(preset.maxDurMs, Math.max(preset.minDurMs, desiredForCps));

    let endMs = Math.max(grp.endMs, grp.startMs + Math.min(minTargetDur, grp.endMs - grp.startMs + 300));
    const hardUpper = Math.min(maxTimelineEnd, nextStartMs - preset.minGapMs);
    endMs = Math.min(endMs, hardUpper);
    endMs = Math.max(grp.startMs + 50, endMs);

    result.push({
      index: result.length + 1,
      startMs: grp.startMs,
      endMs,
      lines,
      text: lines.join('\n'),
      words: grp.words,
    });
  }

  return result;
}

export function formatSrtFromMsCues(cues: readonly RenderCueMs[]): string {
  if (cues.length === 0) return '';
  return (
    cues
      .map((cue, idx) => {
        const start = formatSrtTimestampFromMs(cue.startMs, ',');
        const end = formatSrtTimestampFromMs(Math.max(cue.startMs + 50, cue.endMs), ',');
        return `${idx + 1}\n${start} --> ${end}\n${cue.lines.join('\n')}`;
      })
      .join('\n\n') + '\n'
  );
}

export function formatVttFromMsCues(cues: readonly RenderCueMs[]): string {
  if (cues.length === 0) return 'WEBVTT\n';
  return (
    'WEBVTT\n\n' +
    cues
      .map((cue) => {
        const start = formatSrtTimestampFromMs(cue.startMs, '.');
        const end = formatSrtTimestampFromMs(Math.max(cue.startMs + 50, cue.endMs), '.');
        return `${start} --> ${end}\n${cue.lines.join('\n')}`;
      })
      .join('\n\n') +
    '\n'
  );
}

export function formatPlainTextFromIr(ir: CanonicalTranscriptIr): string {
  const activeSegs = ir.segments.filter((s) => !s.dropped && s.text.trim().length > 0);
  if (activeSegs.length > 0) {
    return activeSegs.map((s) => s.text.trim()).join(' ') + '\n';
  }
  return ir.words.map((w) => w.text).join(' ').trim() + '\n';
}

/**
 * Matches cue words against cached IR word timings, falling back to proportional interpolation
 * across [cue.startSec, cue.endSec] so every cue can play progressive kinetic word reveals.
 */
export function deriveCueWordsWithTimings(
  cue: SrtCue,
  irWords?: readonly TimedSrtWord[],
): TimedSrtWord[] {
  const words = cue.text.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (words.length === 0) return [];

  if (irWords && irWords.length > 0) {
    const windowWords = irWords.filter(
      (w) => w.endSec >= cue.startSec - 0.18 && w.startSec <= cue.endSec + 0.18,
    );
    if (windowWords.length >= Math.max(1, Math.floor(words.length * 0.6))) {
      const matched: TimedSrtWord[] = [];
      let cursor = 0;
      for (const word of words) {
        const cleanW = word.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
        let found = -1;
        for (let j = cursor; j < windowWords.length; j++) {
          const cleanCandidate = windowWords[j]!.text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
          if (cleanCandidate === cleanW || !cleanW) {
            found = j;
            break;
          }
        }
        if (found !== -1) {
          matched.push({
            text: word,
            startSec: windowWords[found]!.startSec,
            endSec: windowWords[found]!.endSec,
          });
          cursor = found + 1;
        } else {
          const prevEnd = matched[matched.length - 1]?.endSec ?? cue.startSec;
          matched.push({ text: word, startSec: prevEnd, endSec: prevEnd + 0.14 });
        }
      }
      return matched;
    }
  }

  const totalDur = Math.max(words.length * 0.12, cue.endSec - cue.startSec);
  const effectiveSpan = totalDur * 0.88;
  const totalChars = Math.max(1, words.reduce((sum, w) => sum + w.length, 0));
  let cursor = cue.startSec;

  return words.map((word) => {
    const dur = Math.max(0.08, (word.length / totalChars) * effectiveSpan);
    const startSec = Number(cursor.toFixed(3));
    const endSec = Number(Math.min(cue.endSec, cursor + dur).toFixed(3));
    cursor += dur;
    return { text: word, startSec, endSec };
  });
}

export function splitTimedWordsIntoBubblePages(
  words: readonly TimedSrtWord[],
  maxCharsPerPage: number = QUESTION_SRT_CONFIG.BUBBLE_PAGE_CHARS,
): Array<{ words: TimedSrtWord[]; text: string }> {
  if (words.length === 0) return [];
  const pages: Array<{ words: TimedSrtWord[]; text: string }> = [];
  let bucket: TimedSrtWord[] = [];
  let charLen = 0;

  for (const word of words) {
    const nextLen = bucket.length === 0 ? word.text.length : charLen + 1 + word.text.length;
    if (bucket.length > 0 && nextLen > maxCharsPerPage) {
      pages.push({ words: bucket, text: bucket.map((w) => w.text).join(' ') });
      bucket = [word];
      charLen = word.text.length;
    } else {
      bucket.push(word);
      charLen = nextLen;
    }
  }

  if (bucket.length > 0) {
    pages.push({ words: bucket, text: bucket.map((w) => w.text).join(' ') });
  }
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
