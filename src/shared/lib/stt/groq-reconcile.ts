import { GROQ_PIPELINE_CONFIG } from '@/shared/config';
import type {
  CanonicalTranscriptIr,
  IrSegmentMeta,
  IrWord,
  Manifest,
  Ms,
  RawGroqChunkRecord,
  SeamReport,
} from './groq-types';
import type { WhisperSegment } from './srt';

function normalizeToken(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '')
    .trim();
}

function alignSegmentDisplayText(segmentText: string, chunkWords: IrWord[]): { aligned: boolean } {
  const tokens = segmentText.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  if (tokens.length === 0 || chunkWords.length === 0) {
    return { aligned: true };
  }
  if (tokens.length === chunkWords.length) {
    for (let i = 0; i < tokens.length; i++) {
      chunkWords[i]!.text = tokens[i]!;
    }
    return { aligned: true };
  }

  // Ordered subsequence alignment so punctuated tokens attach cleanly without drifting timing.
  let wIdx = 0;
  let matched = 0;
  for (const tok of tokens) {
    const normTok = normalizeToken(tok);
    if (!normTok) continue;
    let probe = wIdx;
    while (probe < chunkWords.length && normalizeToken(chunkWords[probe]!.text) !== normTok) {
      probe += 1;
    }
    if (probe < chunkWords.length) {
      chunkWords[probe]!.text = tok;
      wIdx = probe + 1;
      matched += 1;
    }
  }

  return { aligned: matched >= Math.max(1, Math.floor(chunkWords.length * 0.65)) };
}

function evaluateSegmentQuality(seg: WhisperSegment): { flags: string[]; dropped: boolean } {
  const flags: string[] = [];
  const t = GROQ_PIPELINE_CONFIG.QUALITY_THRESHOLDS;
  const compressionRatio = seg.compression_ratio ?? 0;
  const avgLogprob = seg.avg_logprob ?? 0;
  const noSpeechProb = seg.no_speech_prob ?? 0;

  if (compressionRatio > t.COMPRESSION_RATIO_MAX) flags.push('HIGH_COMPRESSION');
  if (seg.avg_logprob !== undefined && avgLogprob < t.AVG_LOGPROB_MIN) flags.push('LOW_CONFIDENCE');
  if (seg.no_speech_prob !== undefined && noSpeechProb > t.NO_SPEECH_PROB_MAX) {
    flags.push('HIGH_NO_SPEECH');
  }

  const dropped =
    seg.no_speech_prob !== undefined &&
    seg.avg_logprob !== undefined &&
    noSpeechProb > t.NO_SPEECH_PROB_MAX &&
    avgLogprob < t.AVG_LOGPROB_MIN;

  return { flags, dropped };
}

export interface NormalizedChunk {
  chunkIndex: number;
  segments: IrSegmentMeta[];
  words: IrWord[];
}

export function validateChunkPayloadShape(record: RawGroqChunkRecord): boolean {
  const extDurMs = Math.max(0, record.extEndMs - record.extStartMs);
  const maxLocalSec = (extDurMs + GROQ_PIPELINE_CONFIG.DURATION_BOUNDARY_TOLERANCE_MS) / 1000;
  const segs = record.payload.segments ?? [];
  const words = record.payload.words ?? [];

  if (segs.length === 0 && !record.payload.text?.trim()) {
    return false;
  }

  let prevStart = -0.001;
  for (const seg of segs) {
    if (!Number.isFinite(seg.start) || !Number.isFinite(seg.end)) return false;
    if (seg.start < -0.05 || seg.end > maxLocalSec || seg.end < seg.start) return false;
    if (seg.start + 0.05 < prevStart) return false;
    prevStart = seg.start;
  }

  for (const w of words) {
    if (!Number.isFinite(w.start) || !Number.isFinite(w.end)) return false;
    if (w.start < -0.05 || w.end > maxLocalSec) return false;
  }

  return true;
}

export function normalizeAndFilterChunk(record: RawGroqChunkRecord): NormalizedChunk {
  const { chunkIndex, extStartMs, extEndMs, payload } = record;
  const maxGlobalMs = extEndMs + GROQ_PIPELINE_CONFIG.DURATION_BOUNDARY_TOLERANCE_MS;
  const clampGlobal = (sec: number): Ms =>
    Math.min(maxGlobalMs, Math.max(extStartMs, extStartMs + Math.round(sec * 1000)));

  const rawSegments = payload.segments ?? [];
  const segments: IrSegmentMeta[] = rawSegments.map((seg, idx) => {
    const { flags, dropped } = evaluateSegmentQuality(seg);
    return {
      chunkIndex,
      id: seg.id ?? idx,
      startMs: clampGlobal(seg.start),
      endMs: Math.max(clampGlobal(seg.start), clampGlobal(seg.end)),
      text: seg.text.replace(/\s+/g, ' ').trim(),
      avgLogprob: seg.avg_logprob ?? 0,
      compressionRatio: seg.compression_ratio ?? 1,
      noSpeechProb: seg.no_speech_prob ?? 0,
      flags,
      dropped,
    };
  });

  const activeSegments = segments.filter((s) => !s.dropped);
  const rawWords = payload.words ?? [];
  const words: IrWord[] = [];

  if (rawWords.length > 0) {
    for (let i = 0; i < rawWords.length; i++) {
      const rw = rawWords[i]!;
      const text = rw.word.trim();
      if (!text) continue;
      const startMs = clampGlobal(rw.start);
      const endMs = Math.max(startMs + 20, clampGlobal(rw.end));
      const midMs = Math.round((startMs + endMs) / 2);

      const parentSeg =
        segments.find((s) => midMs >= s.startMs - 40 && midMs <= s.endMs + 40) ?? segments[0];
      if (parentSeg?.dropped) continue;

      words.push({
        text,
        startMs,
        endMs,
        chunkIndex,
        segmentId: parentSeg?.id ?? 0,
        wordIndex: i,
        qualityFlags: parentSeg?.flags.length ? [...parentSeg.flags] : undefined,
      });
    }

    for (const seg of activeSegments) {
      const segWords = words.filter((w) => w.segmentId === seg.id);
      const aligned = alignSegmentDisplayText(seg.text, segWords);
      if (!aligned.aligned && !seg.flags.includes('unaligned')) {
        seg.flags.push('unaligned');
      }
    }
  } else {
    // Segment-level timing fallback when word granularity is empty.
    for (const seg of activeSegments) {
      const tokens = seg.text.split(' ').filter(Boolean);
      const span = Math.max(tokens.length * 80, seg.endMs - seg.startMs);
      const totalChars = Math.max(1, tokens.reduce((sum, tok) => sum + tok.length, 0));
      let cursor = seg.startMs;

      for (let i = 0; i < tokens.length; i++) {
        const tok = tokens[i]!;
        const share = Math.max(60, Math.round((tok.length / totalChars) * span));
        const endMs = i === tokens.length - 1 ? Math.max(cursor + 60, seg.endMs) : cursor + share;
        words.push({
          text: tok,
          startMs: cursor,
          endMs,
          chunkIndex,
          segmentId: seg.id,
          wordIndex: i,
          qualityFlags: seg.flags.length ? [...seg.flags] : undefined,
        });
        cursor = endMs;
      }
    }
  }

  return { chunkIndex, segments, words };
}

function findUnionSilences(
  intervals: Array<{ startMs: Ms; endMs: Ms }>,
  winStart: Ms,
  winEnd: Ms,
  minGapMs: Ms,
): Array<{ startMs: Ms; endMs: Ms; midMs: Ms }> {
  const clipped = intervals
    .map((iv) => ({ startMs: Math.max(winStart, iv.startMs), endMs: Math.min(winEnd, iv.endMs) }))
    .filter((iv) => iv.endMs > iv.startMs)
    .sort((a, b) => a.startMs - b.startMs);

  const merged: Array<{ startMs: Ms; endMs: Ms }> = [];
  for (const iv of clipped) {
    const prev = merged[merged.length - 1];
    if (!prev || iv.startMs > prev.endMs) {
      merged.push({ ...iv });
    } else {
      prev.endMs = Math.max(prev.endMs, iv.endMs);
    }
  }

  const gaps: Array<{ startMs: Ms; endMs: Ms; midMs: Ms }> = [];
  let cursor = winStart;
  for (const iv of merged) {
    if (iv.startMs - cursor >= minGapMs) {
      gaps.push({
        startMs: cursor,
        endMs: iv.startMs,
        midMs: Math.round((cursor + iv.startMs) / 2),
      });
    }
    cursor = Math.max(cursor, iv.endMs);
  }
  if (winEnd - cursor >= minGapMs) {
    gaps.push({
      startMs: cursor,
      endMs: winEnd,
      midMs: Math.round((cursor + winEnd) / 2),
    });
  }
  return gaps;
}

function findLcsAlignmentCut(aWords: readonly IrWord[], bWords: readonly IrWord[], boundaryMs: Ms): Ms | null {
  const aNorm = aWords.map((w) => normalizeToken(w.text));
  const bNorm = bWords.map((w) => normalizeToken(w.text));
  if (aNorm.length === 0 || bNorm.length === 0) return null;

  let bestLen = 0;
  let bestMid: Ms | null = null;
  for (let i = 0; i < aNorm.length; i++) {
    for (let j = 0; j < bNorm.length; j++) {
      let run = 0;
      while (
        i + run < aNorm.length &&
        j + run < bNorm.length &&
        aNorm[i + run] &&
        aNorm[i + run] === bNorm[j + run]
      ) {
        run += 1;
      }
      if (run > bestLen) {
        bestLen = run;
        const midWordA = aWords[i + Math.floor(run / 2)]!;
        bestMid = Math.round((midWordA.startMs + midWordA.endMs) / 2);
      }
    }
  }

  if (bestLen >= 2 && bestMid !== null) return bestMid;
  return boundaryMs ? null : null;
}

function computeWindowDivergence(aWords: readonly IrWord[], bWords: readonly IrWord[]): number {
  const setA = new Set(aWords.map((w) => normalizeToken(w.text)).filter(Boolean));
  const setB = new Set(bWords.map((w) => normalizeToken(w.text)).filter(Boolean));
  if (setA.size === 0 && setB.size === 0) return 1;
  if (setA.size === 0 || setB.size === 0) return 0;

  let overlap = 0;
  for (const t of setA) {
    if (setB.has(t)) overlap += 1;
  }
  return overlap / Math.max(setA.size, setB.size);
}

export function computeSeamCut(params: {
  seamIndex: number;
  boundaryMs: Ms;
  padMs: Ms;
  leftWords: readonly IrWord[];
  rightWords: readonly IrWord[];
}): SeamReport {
  const { seamIndex, boundaryMs, padMs, leftWords, rightWords } = params;
  const initialG = Math.min(GROQ_PIPELINE_CONFIG.SEAM_SEARCH_HALF_WINDOW_MS, Math.max(1_000, padMs));
  const maxG = Math.max(initialG, padMs - 1_000);
  const windowsToTry = initialG < maxG ? [initialG, maxG] : [initialG];

  let cutMs: Ms | null = null;
  let method: SeamReport['method'] = 'midpoint';
  let degraded = false;
  const flags: string[] = [];

  for (const g of windowsToTry) {
    const winStart = boundaryMs - g;
    const winEnd = boundaryMs + g;
    const aWin = leftWords.filter((w) => w.endMs >= winStart && w.startMs <= winEnd);
    const bWin = rightWords.filter((w) => w.endMs >= winStart && w.startMs <= winEnd);
    const gaps = findUnionSilences(
      [...aWin, ...bWin],
      winStart,
      winEnd,
      GROQ_PIPELINE_CONFIG.SEAM_MIN_GAP_MS,
    );

    if (gaps.length > 0) {
      gaps.sort((x, y) => Math.abs(x.midMs - boundaryMs) - Math.abs(y.midMs - boundaryMs));
      cutMs = gaps[0]!.midMs;
      method = 'common-gap';
      break;
    }
  }

  if (cutMs === null) {
    degraded = true;
    flags.push('degraded');
    const aWin = leftWords.filter((w) => w.endMs >= boundaryMs - maxG && w.startMs <= boundaryMs + maxG);
    const bWin = rightWords.filter((w) => w.endMs >= boundaryMs - maxG && w.startMs <= boundaryMs + maxG);
    const alignedCut = findLcsAlignmentCut(aWin, bWin, boundaryMs);
    if (alignedCut !== null) {
      cutMs = alignedCut;
      method = 'text-align';
    } else {
      cutMs = boundaryMs;
      method = 'midpoint';
    }
  }

  const aAudit = leftWords.filter((w) => w.endMs >= cutMs - initialG && w.startMs <= cutMs + initialG);
  const bAudit = rightWords.filter((w) => w.endMs >= cutMs - initialG && w.startMs <= cutMs + initialG);
  const divergence = computeWindowDivergence(aAudit, bAudit);
  if (divergence < GROQ_PIPELINE_CONFIG.SEAM_DIVERGENCE_THRESHOLD) {
    flags.push('seam_divergence');
  }

  return { index: seamIndex, boundaryMs, cutMs, method, degraded, divergence, flags };
}

/**
 * Reconciles raw chunk responses into one global integer-ms CanonicalTranscriptIr
 * with common-gap seam cuts, >=3-word seam duplicate removal, and hole auditing.
 */
export function reconcileChunksToIr(
  manifest: Manifest,
  rawChunks: readonly RawGroqChunkRecord[],
): CanonicalTranscriptIr {
  const normalizedByChunk = new Map<number, NormalizedChunk>();
  for (const raw of rawChunks) {
    normalizedByChunk.set(raw.chunkIndex, normalizeAndFilterChunk(raw));
  }

  const seams: SeamReport[] = [];
  const padMs = GROQ_PIPELINE_CONFIG.CHUNK_PAD_MS;
  for (let i = 0; i < manifest.chunks.length - 1; i++) {
    const leftChunk = normalizedByChunk.get(i);
    const rightChunk = normalizedByChunk.get(i + 1);
    seams.push(
      computeSeamCut({
        seamIndex: i,
        boundaryMs: manifest.chunks[i]!.coreEndMs,
        padMs,
        leftWords: leftChunk?.words ?? [],
        rightWords: rightChunk?.words ?? [],
      }),
    );
  }

  const mergedWords: IrWord[] = [];
  const mergedSegments: IrSegmentMeta[] = [];
  const minDupWords = GROQ_PIPELINE_CONFIG.DUPLICATE_NGRAM_MIN_WORDS;

  for (let i = 0; i < manifest.chunks.length; i++) {
    const chunk = normalizedByChunk.get(i);
    if (!chunk) continue;

    const loMs = i === 0 ? 0 : seams[i - 1]!.cutMs;
    const hiMs = i === manifest.chunks.length - 1 ? manifest.durationMs + 500 : seams[i]!.cutMs;

    mergedSegments.push(
      ...chunk.segments.filter((s) => {
        const mid = Math.round((s.startMs + s.endMs) / 2);
        return mid >= loMs && mid <= hiMs;
      }),
    );

    const owned = chunk.words.filter((w) => w.startMs >= loMs && w.endMs <= hiMs);

    // §7.7 Duplicate guard: strip >=3 overlapping normalized words immediately across the seam cut.
    let trimFront = 0;
    if (mergedWords.length >= minDupWords && owned.length >= minDupWords) {
      const maxCheck = Math.min(8, mergedWords.length, owned.length);
      for (let len = maxCheck; len >= minDupWords; len--) {
        const prevSlice = mergedWords.slice(mergedWords.length - len).map((w) => normalizeToken(w.text));
        const nextSlice = owned.slice(0, len).map((w) => normalizeToken(w.text));
        if (prevSlice.every((tok, idx) => tok && tok === nextSlice[idx])) {
          trimFront = len;
          break;
        }
      }
    }

    mergedWords.push(...owned.slice(trimFront));
  }

  const globalFlags: string[] = [];
  if (seams.some((s) => s.degraded)) globalFlags.push('seam_degraded');
  if (seams.some((s) => s.flags.includes('seam_divergence'))) globalFlags.push('seam_divergence');

  // §7.7 Possible loss check (> 8s hole where surrounding speech probability indicates speech existed).
  for (let i = 1; i < mergedWords.length; i++) {
    const prev = mergedWords[i - 1]!;
    const curr = mergedWords[i]!;
    if (curr.startMs - prev.endMs > GROQ_PIPELINE_CONFIG.SEAM_MAX_HOLE_MS) {
      const holeSeg = mergedSegments.find(
        (s) => s.chunkIndex === prev.chunkIndex && s.id === prev.segmentId,
      );
      if (!holeSeg || holeSeg.noSpeechProb < GROQ_PIPELINE_CONFIG.QUALITY_THRESHOLDS.HOLE_NO_SPEECH_MAX) {
        globalFlags.push('possible_loss');
        break;
      }
    }
  }

  return {
    version: 1,
    durationMs: manifest.durationMs,
    model: manifest.model,
    language: manifest.language,
    words: mergedWords,
    segments: mergedSegments,
    seams,
    flags: Array.from(new Set(globalFlags)),
  };
}
