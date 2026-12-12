import { describe, expect, it } from 'vitest';
import {
  computeTotalKeptDuration,
  createInitialRegionsState,
  createRegionsFromVadSegments,
  moveRegionEdge,
  removeRegionById,
  shiftRegionWindow,
  splitRegionAtCursor,
} from './audio-region-codec';

describe('audio-region-codec', () => {
  it('converts VAD segments into span or multi-clip keep timelines cleanly', () => {
    const segs = [
      { startSec: 0.6, endSec: 1.4, avgProbability: 0.9 },
      { startSec: 2.8, endSec: 4.1, avgProbability: 0.88 },
    ];

    const span = createRegionsFromVadSegments(segs, 5.0, 'span');
    expect(span.regions).toHaveLength(1);
    expect(span.regions[0]!.startSec).toBeLessThan(0.6);
    expect(span.regions[0]!.endSec).toBeGreaterThan(4.1);

    const multi = createRegionsFromVadSegments(segs, 5.0, 'multi');
    expect(multi.regions).toHaveLength(2);
    expect(computeTotalKeptDuration(multi.regions)).toBeLessThan(3.0);
  });

  it('splits region at cursor, moves edges, shifts, merges overlaps, and deletes safely', () => {
    const initial = createInitialRegionsState(6.0);
    const split = splitRegionAtCursor(initial, 3.0);
    expect(split.regions).toHaveLength(2);
    expect(split.activeRegionId).toBe('reg-2');

    const moved = moveRegionEdge(split, 'reg-1', 'end', 3.01, 6.0);
    expect(moved.regions).toHaveLength(1);

    const splitAgain = splitRegionAtCursor(moved, 2.5);
    const shifted = shiftRegionWindow(splitAgain, 'reg-1', 0.1, 6.0);
    expect(shifted.regions.length).toBeGreaterThanOrEqual(1);

    const afterRemove = removeRegionById(splitAgain, 'reg-2');
    expect(afterRemove.regions).toHaveLength(1);
    expect(removeRegionById(afterRemove, 'reg-1').regions).toHaveLength(1);
  });
});
