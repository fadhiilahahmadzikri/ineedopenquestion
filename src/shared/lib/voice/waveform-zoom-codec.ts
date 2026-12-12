import { SOUND_STUDIO_LIMITS, type QuestionAudioExportFormat } from '@/shared/config';
import type { AudioKeepRegion } from './audio-region-codec';

export interface AudioViewportWindow {
  readonly zoom: number;
  readonly viewStartSec: number;
  readonly viewEndSec: number;
}

export interface AudioWindowPeak {
  readonly min: number;
  readonly max: number;
}

export interface TimeInterval {
  readonly startSec: number;
  readonly endSec: number;
}

export function createFullViewport(durationSec: number): AudioViewportWindow {
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  return {
    zoom: 1,
    viewStartSec: 0,
    viewEndSec: safeDuration,
  };
}

export function zoomViewportAroundAnchor(
  current: AudioViewportWindow,
  zoomMultiplier: number,
  anchorRatioX: number,
  durationSec: number,
  minVisibleSec: number = SOUND_STUDIO_LIMITS.MIN_VISIBLE_WINDOW_SEC,
  maxZoom: number = SOUND_STUDIO_LIMITS.MAX_ZOOM_FACTOR,
): AudioViewportWindow {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return createFullViewport(0);
  }
  const currentSpan = Math.max(0.001, current.viewEndSec - current.viewStartSec);
  const ratio = Math.max(0, Math.min(1, Number.isFinite(anchorRatioX) ? anchorRatioX : 0.5));
  const anchorTime = current.viewStartSec + ratio * currentSpan;

  const minAllowedSpan = Math.min(durationSec, Math.max(minVisibleSec, durationSec / maxZoom));
  const nextSpan = Math.max(minAllowedSpan, Math.min(durationSec, currentSpan / zoomMultiplier));
  const nextZoom = durationSec / nextSpan;

  if (nextZoom <= 1.01) {
    return createFullViewport(durationSec);
  }

  const maxStart = Math.max(0, durationSec - nextSpan);
  const nextStart = Math.max(0, Math.min(maxStart, anchorTime - ratio * nextSpan));
  return {
    zoom: Number(nextZoom.toFixed(2)),
    viewStartSec: nextStart,
    viewEndSec: Math.min(durationSec, nextStart + nextSpan),
  };
}

export function panViewportBySec(
  current: AudioViewportWindow,
  deltaSec: number,
  durationSec: number,
): AudioViewportWindow {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return createFullViewport(0);
  const span = current.viewEndSec - current.viewStartSec;
  if (span >= durationSec) return createFullViewport(durationSec);
  const maxStart = Math.max(0, durationSec - span);
  const nextStart = Math.max(0, Math.min(maxStart, current.viewStartSec + deltaSec));
  return {
    zoom: current.zoom,
    viewStartSec: nextStart,
    viewEndSec: nextStart + span,
  };
}

export function panViewportToCenterRatio(
  current: AudioViewportWindow,
  centerRatio: number,
  durationSec: number,
): AudioViewportWindow {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return createFullViewport(0);
  const span = current.viewEndSec - current.viewStartSec;
  if (span >= durationSec) return createFullViewport(durationSec);
  const clampedCenter = Math.max(0, Math.min(1, centerRatio)) * durationSec;
  const maxStart = Math.max(0, durationSec - span);
  const nextStart = Math.max(0, Math.min(maxStart, clampedCenter - span / 2));
  return {
    zoom: current.zoom,
    viewStartSec: nextStart,
    viewEndSec: nextStart + span,
  };
}

export function timeToNormalizedX(timeSec: number, viewport: AudioViewportWindow): number {
  const span = viewport.viewEndSec - viewport.viewStartSec;
  if (span <= 0) return 0;
  return (timeSec - viewport.viewStartSec) / span;
}

export function normalizedXToTime(ratioX: number, viewport: AudioViewportWindow): number {
  const span = viewport.viewEndSec - viewport.viewStartSec;
  const clamped = Math.max(0, Math.min(1, ratioX));
  return viewport.viewStartSec + clamped * span;
}

export function computeShadedGapIntervals(
  regions: readonly AudioKeepRegion[],
  viewStartSec: number,
  viewEndSec: number,
): readonly TimeInterval[] {
  if (viewEndSec <= viewStartSec) return [];
  const gaps: TimeInterval[] = [];
  let edge = viewStartSec;
  const sorted = [...regions].sort((a, b) => a.startSec - b.startSec);
  for (const region of sorted) {
    if (region.endSec <= viewStartSec) continue;
    if (region.startSec >= viewEndSec) break;
    if (region.startSec > edge) {
      gaps.push({ startSec: edge, endSec: Math.min(region.startSec, viewEndSec) });
    }
    edge = Math.max(edge, region.endSec);
  }
  if (edge < viewEndSec) {
    gaps.push({ startSec: edge, endSec: viewEndSec });
  }
  return gaps;
}

/**
 * Samples bidirectional `{ min, max }` peaks strictly within `[viewStartSec..viewEndSec]`
 * so zoomed-in edits reveal sample-accurate speech transients without re-decoding audio.
 */
export function sampleTrackWindowEnvelope(
  channels: readonly Float32Array[],
  durationSec: number,
  viewStartSec: number,
  viewEndSec: number,
  bucketCount: number = SOUND_STUDIO_LIMITS.CANVAS_WAVEFORM_BUCKETS,
): readonly AudioWindowPeak[] {
  if (channels.length === 0 || bucketCount <= 0 || durationSec <= 0) return [];
  const totalFrames = channels[0]?.length ?? 0;
  if (totalFrames === 0) return [];

  const startRatio = Math.max(0, Math.min(1, viewStartSec / durationSec));
  const endRatio = Math.max(startRatio, Math.min(1, viewEndSec / durationSec));
  const frameStart = Math.floor(startRatio * totalFrames);
  const frameEnd = Math.max(
    frameStart + 1,
    Math.min(totalFrames, Math.ceil(endRatio * totalFrames)),
  );
  const spanFrames = frameEnd - frameStart;
  const left = channels[0]!;
  const right = channels.length > 1 ? (channels[1] ?? left) : left;
  const samplesPerBucket = Math.max(1, Math.floor(spanFrames / bucketCount));
  const stride = Math.max(1, Math.floor(samplesPerBucket / 24));
  const peaks: AudioWindowPeak[] = new Array(bucketCount);

  for (let i = 0; i < bucketCount; i++) {
    const bStart = frameStart + Math.floor((i * spanFrames) / bucketCount);
    const bEnd = Math.min(
      frameEnd,
      frameStart + Math.floor(((i + 1) * spanFrames) / bucketCount),
    );
    let min = 1;
    let max = -1;
    for (let idx = bStart; idx < bEnd; idx += stride) {
      const mono =
        channels.length > 1 ? ((left[idx] ?? 0) + (right[idx] ?? 0)) * 0.5 : (left[idx] ?? 0);
      if (mono < min) min = mono;
      if (mono > max) max = mono;
    }
    if (min > max) {
      min = 0;
      max = 0;
    }
    peaks[i] = { min, max };
  }

  return peaks;
}

/** Deterministic size estimator for exported studio audio across compressed & lossless codecs. */
export function estimateAudioOutputBytes(input: {
  format: QuestionAudioExportFormat;
  durationSec: number;
  sampleRate?: number;
  channelCount?: 1 | 2;
  bitrateKbps?: number;
}): number {
  const sec = Math.max(0, input.durationSec);
  if (sec <= 0) return 0;
  const channels = input.channelCount ?? SOUND_STUDIO_LIMITS.DEFAULT_CHANNEL_COUNT;
  const rate = Math.max(8_000, input.sampleRate ?? 44_100);

  if (input.format === 'wav') {
    return Math.round(44 + sec * rate * channels * 2);
  }
  if (input.format === 'flac') {
    return Math.round(4096 + sec * rate * channels * 2 * 0.56);
  }
  const bitrateKbps =
    input.format === 'webm' || input.format === 'ogg'
      ? 96
      : (input.bitrateKbps ?? SOUND_STUDIO_LIMITS.DEFAULT_MP3_BITRATE_KBPS);
  return Math.round(1024 + (sec * bitrateKbps * 1000) / 8);
}
