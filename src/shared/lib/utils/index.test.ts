import { describe, expect, it } from 'vitest';
import { formatRemainingDurationLabel } from './index';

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
