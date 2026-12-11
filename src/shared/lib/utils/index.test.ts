import { describe, expect, it } from 'vitest';
import { formatCounterBadge, formatRemainingDurationLabel } from './index';

describe('formatCounterBadge', () => {
  it('returns null displayCount for zero, negative, or non-finite values', () => {
    expect(formatCounterBadge(0)).toEqual({
      count: 0,
      displayCount: null,
      maxCount: 99,
      isCapped: false,
    });
    expect(formatCounterBadge(-4)).toEqual({
      count: 0,
      displayCount: null,
      maxCount: 99,
      isCapped: false,
    });
    expect(formatCounterBadge(Number.NaN)).toEqual({
      count: 0,
      displayCount: null,
      maxCount: 99,
      isCapped: false,
    });
  });

  it('formats values up to maxCount verbatim and caps higher counts as maxCount+', () => {
    expect(formatCounterBadge(1)).toEqual({
      count: 1,
      displayCount: '1',
      maxCount: 99,
      isCapped: false,
    });
    expect(formatCounterBadge(99)).toEqual({
      count: 99,
      displayCount: '99',
      maxCount: 99,
      isCapped: false,
    });
    expect(formatCounterBadge(100)).toEqual({
      count: 100,
      displayCount: '99+',
      maxCount: 99,
      isCapped: true,
    });
    expect(formatCounterBadge(12, 9)).toEqual({
      count: 12,
      displayCount: '9+',
      maxCount: 9,
      isCapped: true,
    });
  });
});

describe('formatRemainingDurationLabel', () => {
  it('uses detik scale when 60 seconds or fewer remain', () => {
    expect(formatRemainingDurationLabel(0, 'id-ID')).toBe('0 detik lagi');
    expect(formatRemainingDurationLabel(1000, 'id-ID')).toBe('1 detik lagi');
    expect(formatRemainingDurationLabel(45_000, 'id-ID')).toBe('45 detik lagi');
    expect(formatRemainingDurationLabel(60_000, 'id-ID')).toBe('60 detik lagi');
    expect(formatRemainingDurationLabel(45_000, 'en-US')).toBe('45 sec left');
  });

  it('uses menit scale when between 61 and 3599 seconds remain', () => {
    expect(formatRemainingDurationLabel(61_000, 'id-ID')).toBe('1,1 menit lagi');
    expect(formatRemainingDurationLabel(90_000, 'id-ID')).toBe('1,5 menit lagi');
    expect(formatRemainingDurationLabel(120_000, 'id-ID')).toBe('2 menit lagi');
    expect(formatRemainingDurationLabel(234_000, 'id-ID')).toBe('3,9 menit lagi');
    expect(formatRemainingDurationLabel(3_599_000, 'id-ID')).toBe('59,9 menit lagi');
    expect(formatRemainingDurationLabel(90_000, 'en-US')).toBe('1.5 min left');
  });

  it('uses jam scale when 3600 seconds or more remain', () => {
    expect(formatRemainingDurationLabel(3_600_000, 'id-ID')).toBe('1 jam lagi');
    expect(formatRemainingDurationLabel(5_400_000, 'id-ID')).toBe('1,5 jam lagi');
    expect(formatRemainingDurationLabel(5_400_000, 'en-US')).toBe('1.5 hr left');
  });
});
