import { describe, expect, it } from 'vitest';
import { computeFluidCanvasSize } from './fluid-wave-renderer';

describe('computeFluidCanvasSize', () => {
  it('caps large desktop hero dimensions proportionally within pixel budget', () => {
    const hero = computeFluidCanvasSize(1480, 426, 460, 170, 200, 80);
    expect(hero.width).toBeLessThanOrEqual(460);
    expect(hero.height).toBeLessThanOrEqual(170);
    expect(hero.width * hero.height).toBeLessThanOrEqual(78200);
    expect(hero.width / hero.height).toBeCloseTo(1480 / 426, 1);
  });

  it('caps mobile respondent footer and audio cover squares cleanly', () => {
    const mobileFooter = computeFluidCanvasSize(390, 250, 460, 170, 200, 80);
    expect(mobileFooter.width).toBeLessThanOrEqual(460);
    expect(mobileFooter.height).toBeLessThanOrEqual(170);

    const cover = computeFluidCanvasSize(128, 112, 96, 96, 48, 48);
    expect(cover).toEqual({ width: 96, height: 84 });
  });
});
