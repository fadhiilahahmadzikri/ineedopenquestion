import { QUESTION_AUDIO_CAPTURE_CONFIG, SOUND_STUDIO_LIMITS } from '@/shared/config';
import type { SpeechSegment } from './vad-detector';

export interface AudioKeepRegion {
  readonly id: string;
  readonly startSec: number;
  readonly endSec: number;
}

export interface AudioRegionsState {
  readonly regions: readonly AudioKeepRegion[];
  readonly activeRegionId: string;
}

function nextRegionId(regions: readonly AudioKeepRegion[]): string {
  let maxId = 0;
  for (const r of regions) {
    const match = /^reg-(\d+)$/.exec(r.id);
    if (match) {
      maxId = Math.max(maxId, Number(match[1]));
    }
  }
  return `reg-${maxId + 1}`;
}

export function sortKeepRegions(regions: readonly AudioKeepRegion[]): readonly AudioKeepRegion[] {
  return [...regions].sort((a, b) =>
    a.startSec !== b.startSec ? a.startSec - b.startSec : a.endSec - b.endSec,
  );
}

export function createInitialRegionsState(durationSec: number): AudioRegionsState {
  const safeDuration = Number.isFinite(durationSec) && durationSec > 0 ? durationSec : 0;
  return {
    regions: [{ id: 'reg-1', startSec: 0, endSec: safeDuration }],
    activeRegionId: 'reg-1',
  };
}

/**
 * Converts VAD speech segments into keep regions (`span` merges all speech into one outer range;
 * `multi` keeps every detected speech segment so inter-phrase silence gaps are skipped).
 */
export function createRegionsFromVadSegments(
  segments: readonly SpeechSegment[],
  durationSec: number,
  mode: 'span' | 'multi',
  trimStartSecFallback?: number,
  trimEndSecFallback?: number,
): AudioRegionsState {
  const safeDuration = Math.max(0.01, durationSec);
  if (segments.length === 0) {
    const start = Math.max(0, trimStartSecFallback ?? 0);
    const end = Math.max(start, Math.min(safeDuration, trimEndSecFallback ?? safeDuration));
    return {
      regions: [{ id: 'reg-1', startSec: start, endSec: end }],
      activeRegionId: 'reg-1',
    };
  }

  if (mode === 'span') {
    const first = segments[0]!;
    const last = segments[segments.length - 1]!;
    const pre = QUESTION_AUDIO_CAPTURE_CONFIG.PRE_ROLL_MS / 1000;
    const post = QUESTION_AUDIO_CAPTURE_CONFIG.POST_ROLL_MS / 1000;
    const start = Number(Math.max(0, (trimStartSecFallback ?? first.startSec - pre)).toFixed(3));
    const end = Number(
      Math.min(safeDuration, (trimEndSecFallback ?? last.endSec + post)).toFixed(3),
    );
    return {
      regions: [{ id: 'reg-1', startSec: start, endSec: Math.max(start, end) }],
      activeRegionId: 'reg-1',
    };
  }

  const pre = QUESTION_AUDIO_CAPTURE_CONFIG.PRE_ROLL_MS / 1000;
  const post = QUESTION_AUDIO_CAPTURE_CONFIG.POST_ROLL_MS / 1000;
  const multi = segments.map((seg, idx) => ({
    id: `reg-${idx + 1}`,
    startSec: Number(Math.max(0, seg.startSec - pre).toFixed(3)),
    endSec: Number(Math.min(safeDuration, seg.endSec + post).toFixed(3)),
  }));
  return mergeOverlappingRegions(multi, 'reg-1');
}

export function mergeOverlappingRegions(
  regions: readonly AudioKeepRegion[],
  activeRegionId: string,
  mergeGapSec: number = SOUND_STUDIO_LIMITS.MERGE_GAP_THRESHOLD_SEC,
): AudioRegionsState {
  if (regions.length === 0) {
    return { regions: [], activeRegionId: '' };
  }
  const sorted = sortKeepRegions(regions);
  const merged: AudioKeepRegion[] = [];
  let nextActiveId = activeRegionId;

  for (const item of sorted) {
    const prev = merged[merged.length - 1];
    if (prev && item.startSec <= prev.endSec + mergeGapSec) {
      const winnerId = item.id === activeRegionId ? item.id : prev.id;
      if (prev.id === nextActiveId || item.id === nextActiveId) {
        nextActiveId = winnerId;
      }
      merged[merged.length - 1] = {
        id: winnerId,
        startSec: Number(Math.min(prev.startSec, item.startSec).toFixed(3)),
        endSec: Number(Math.max(prev.endSec, item.endSec).toFixed(3)),
      };
    } else {
      merged.push(item);
    }
  }

  if (!merged.some((r) => r.id === nextActiveId)) {
    nextActiveId = merged[0]?.id ?? '';
  }

  return {
    regions: merged,
    activeRegionId: nextActiveId,
  };
}

export function moveRegionEdge(
  state: AudioRegionsState,
  regionId: string,
  edge: 'start' | 'end',
  nextSec: number,
  durationSec: number,
  minClipSec: number = SOUND_STUDIO_LIMITS.MIN_CLIP_SEC,
): AudioRegionsState {
  if (!Number.isFinite(durationSec) || durationSec <= 0) {
    return state;
  }
  const effectiveMin = Math.min(minClipSec, durationSec);
  const updated = state.regions.map((region) => {
    if (region.id !== regionId) return region;
    if (edge === 'start') {
      const maxStart = Math.max(0, region.endSec - effectiveMin);
      const clampedStart = Number(Math.max(0, Math.min(nextSec, maxStart)).toFixed(3));
      return { ...region, startSec: clampedStart };
    }
    const minEnd = Math.min(durationSec, region.startSec + effectiveMin);
    const clampedEnd = Number(Math.min(durationSec, Math.max(nextSec, minEnd)).toFixed(3));
    return { ...region, endSec: clampedEnd };
  });

  return mergeOverlappingRegions(updated, regionId);
}

export function shiftRegionWindow(
  state: AudioRegionsState,
  regionId: string,
  deltaSec: number,
  durationSec: number,
): AudioRegionsState {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return state;
  const updated = state.regions.map((region) => {
    if (region.id !== regionId) return region;
    const span = Math.max(0, region.endSec - region.startSec);
    const maxStart = Math.max(0, durationSec - span);
    const nextStart = Number(Math.max(0, Math.min(region.startSec + deltaSec, maxStart)).toFixed(3));
    return {
      ...region,
      startSec: nextStart,
      endSec: Number(Math.min(durationSec, nextStart + span).toFixed(3)),
    };
  });

  return mergeOverlappingRegions(updated, regionId);
}

function findSplitCandidateRegion(
  regions: readonly AudioKeepRegion[],
  cursorSec: number,
  minClipSec: number,
): AudioKeepRegion | null {
  for (const region of regions) {
    if (
      region.endSec - region.startSec >= minClipSec * 2 + 0.04 &&
      cursorSec >= region.startSec + minClipSec * 0.5 &&
      cursorSec <= region.endSec - minClipSec * 0.5
    ) {
      return region;
    }
  }
  return null;
}

export function splitRegionAtCursor(
  state: AudioRegionsState,
  cursorSec: number,
  minClipSec: number = SOUND_STUDIO_LIMITS.MIN_CLIP_SEC,
  splitGapSec: number = SOUND_STUDIO_LIMITS.MERGE_GAP_THRESHOLD_SEC * 2,
): AudioRegionsState {
  const minSplittable = minClipSec * 2 + 0.04;
  const target =
    findSplitCandidateRegion(state.regions, cursorSec, minClipSec) ??
    state.regions.find(
      (r) => r.id === state.activeRegionId && r.endSec - r.startSec >= minSplittable,
    ) ??
    state.regions.find((r) => r.endSec - r.startSec >= minSplittable);

  if (!target) return state;

  const availableSlack = target.endSec - target.startSec - minClipSec * 2;
  if (availableSlack < 0.04) return state;

  const gap = Math.min(splitGapSec, availableSlack * 0.5);
  const halfGap = gap / 2;
  const splitPoint =
    cursorSec >= target.startSec + minClipSec && cursorSec <= target.endSec - minClipSec
      ? cursorSec
      : (target.startSec + target.endSec) / 2;

  const minCenter = target.startSec + minClipSec + halfGap;
  const maxCenter = target.endSec - minClipSec - halfGap;
  const center = Math.max(minCenter, Math.min(splitPoint, maxCenter));

  const leftRegion: AudioKeepRegion = {
    id: target.id,
    startSec: target.startSec,
    endSec: Number((center - halfGap).toFixed(3)),
  };
  const trailingId = nextRegionId(state.regions);
  const rightRegion: AudioKeepRegion = {
    id: trailingId,
    startSec: Number((center + halfGap).toFixed(3)),
    endSec: target.endSec,
  };

  const nextRegions = state.regions.flatMap((r) =>
    r.id === target.id ? [leftRegion, rightRegion] : [r],
  );
  return {
    regions: sortKeepRegions(nextRegions),
    activeRegionId: trailingId,
  };
}

export function removeRegionById(state: AudioRegionsState, targetId: string): AudioRegionsState {
  if (state.regions.length <= 1) return state;
  const idx = state.regions.findIndex((r) => r.id === targetId);
  if (idx < 0) return state;
  const remaining = state.regions.filter((r) => r.id !== targetId);
  const fallback = remaining[Math.min(idx, remaining.length - 1)]?.id ?? remaining[0]!.id;
  return {
    regions: remaining,
    activeRegionId: state.activeRegionId === targetId ? fallback : state.activeRegionId,
  };
}

export function computeTotalKeptDuration(regions: readonly AudioKeepRegion[]): number {
  let total = 0;
  for (const r of regions) {
    total += Math.max(0, r.endSec - r.startSec);
  }
  return Number(total.toFixed(3));
}
