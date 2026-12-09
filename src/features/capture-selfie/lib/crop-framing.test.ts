import { describe, expect, it } from 'vitest';
import { computeCoverCropRect } from './crop-framing';

describe('computeCoverCropRect', () => {
  it('crops horizontally when landscape camera feeds a 1:1 frame without padding', () => {
    const rect = computeCoverCropRect({
      srcWidth: 1280,
      srcHeight: 720,
      targetAspect: 1,
      maxEdgePx: 1280,
    });

    expect(rect).toEqual({
      cropX: 280,
      cropY: 0,
      cropW: 720,
      cropH: 720,
      destWidth: 720,
      destHeight: 720,
    });
  });

  it('crops vertically when tall portrait feed targets 16:9 widescreen', () => {
    const rect = computeCoverCropRect({
      srcWidth: 720,
      srcHeight: 1280,
      targetAspect: 16 / 9,
      maxEdgePx: 1280,
    });

    expect(rect.cropX).toBe(0);
    expect(rect.cropW).toBe(720);
    expect(rect.cropH).toBe(405);
    expect(rect.cropY).toBe(437);
    expect(rect.destWidth).toBe(720);
    expect(rect.destHeight).toBe(405);
  });

  it('scales down large frames proportionally to maxEdgePx', () => {
    const rect = computeCoverCropRect({
      srcWidth: 3840,
      srcHeight: 2160,
      targetAspect: 4 / 3,
      maxEdgePx: 1280,
    });

    expect(rect.cropW).toBe(2880);
    expect(rect.cropH).toBe(2160);
    expect(rect.destWidth).toBe(1280);
    expect(rect.destHeight).toBe(960);
  });
});
