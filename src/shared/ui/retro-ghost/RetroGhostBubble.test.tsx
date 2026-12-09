import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  BUBBLE_TAIL_HEIGHT,
  buildUnifiedBubbleMask,
  renderUnifiedBubblePixelFrame,
  resolveBubbleTipRatioX,
  resolveUnifiedBubbleGridMetrics,
} from './bubble-mask';
import { computeBubbleTransform, computeGhostCrownScreenY, resolveBubbleTailSide } from './motion-helpers';
import { RetroGhostBubble } from './RetroGhostBubble';

describe('RetroGhostBubble seam-free Bayer 2x2 dithered canvas & crown-locked tail', () => {
  it('suppresses premature spoiler bubble before audio starts and reveals words progressively once audio ticks', () => {
    const wrapRef = createRef<HTMLDivElement>();
    const words = [
      { text: 'Halo', startSec: 0.2, endSec: 0.5 },
      { text: 'nama', startSec: 0.6, endSec: 0.9 },
      { text: 'kamu', startSec: 1.0, endSec: 1.4 },
      { text: 'siapa?', startSec: 1.5, endSec: 2.0 },
    ];

    const { container, rerender } = render(
      <RetroGhostBubble
        bubbleWrapRef={wrapRef}
        bubble={{
          id: 1,
          text: 'Halo nama kamu siapa?',
          variant: 'subtitle',
          tailSide: 'left',
          words,
          currentTimeSec: 0,
        }}
      />,
    );

    expect(screen.queryByText('Halo')).not.toBeInTheDocument();
    expect(container.querySelector('[data-slot="retro-bubble-contour"]')).toBeNull();

    rerender(
      <RetroGhostBubble
        bubbleWrapRef={wrapRef}
        bubble={{
          id: 1,
          text: 'Halo nama kamu siapa?',
          variant: 'subtitle',
          tailSide: 'left',
          words,
          currentTimeSec: 0.25,
        }}
      />,
    );

    expect(screen.getByText('Halo')).toBeInTheDocument();
    expect(screen.queryByText('nama')).not.toBeInTheDocument();
    expect(screen.queryByText('siapa?')).not.toBeInTheDocument();

    const contourCanvas = container.querySelector(
      'canvas[data-slot="retro-bubble-contour"][data-dither="bayer-2x2"]',
    );
    expect(contourCanvas).not.toBeNull();
    expect(container.querySelector('svg')).toBeNull();

    rerender(
      <RetroGhostBubble
        bubbleWrapRef={wrapRef}
        bubble={{
          id: 1,
          text: 'Halo nama kamu siapa?',
          variant: 'subtitle',
          tailSide: 'left',
          words,
          currentTimeSec: 1.6,
        }}
      />,
    );

    expect(screen.getByText('Halo')).toBeInTheDocument();
    expect(screen.getByText('nama')).toBeInTheDocument();
    expect(screen.getByText('kamu')).toBeInTheDocument();
    expect(screen.getByText('siapa?')).toBeInTheDocument();
  });

  it('builds a single seam-free Bayer 2x2 unified pixel mask locking pointer anchor onto crown', () => {
    expect(resolveBubbleTipRatioX('center')).toBe(0.5);
    expect(resolveBubbleTailSide(200, 400)).toBe('center');
    expect(resolveBubbleTailSide(60, 400)).toBe('left');
    expect(resolveBubbleTailSide(340, 400)).toBe('right');

    const metrics = resolveUnifiedBubbleGridMetrics({
      width: 160,
      height: 48,
      tailSide: 'center',
      tipOffsetPx: 120,
    });
    const mask = buildUnifiedBubbleMask(metrics);
    expect(mask.metrics.cssHeight).toBe(48 + BUBBLE_TAIL_HEIGHT + 10);

    const buf = new Uint8ClampedArray(metrics.gridWidth * metrics.gridHeight * 4);
    renderUnifiedBubblePixelFrame(buf, mask, 0.5, 'idle');
    const paintedOpaquePixels = buf.filter((val, idx) => idx % 4 === 3 && val === 255).length;
    expect(paintedOpaquePixels).toBeGreaterThan(200);

    // When bubble shifts near right screen edge, tipOffsetPx moves inside box so tail stays pinned to posX.
    const crownY = computeGhostCrownScreenY({
      renderY: 208,
      spritePx: 180,
      scaleY: 1,
      bobOffset: 0,
    });
    const wideBubbleW = 300;
    const edgeLayout = computeBubbleTransform({
      posX: 320,
      crownScreenY: crownY,
      clampedZ: 0,
      depthScale: 1,
      tailSide: 'center',
      vw: 360,
      vh: 720,
      bubbleWidth: wideBubbleW,
      bubbleHeight: 60,
    });

    const match = edgeLayout.transform.match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px,\s*0\)/);
    expect(match).not.toBeNull();
    const finalBx = Number(match![1]);
    expect(finalBx + wideBubbleW).toBeLessThanOrEqual(354);
    expect(finalBx + edgeLayout.tipOffsetPx).toBeCloseTo(320, 0);
  });

  it('uses fluid 96vw HUG sizing and word wrapping on long subtitle sentences', () => {
    const sentence =
      'Kalau boleh tahu, apa pekerjaan atau kegiatan sehari-hari Bapak atau Ibu saat ini?';
    const words = sentence.split(' ').map((text, idx) => ({
      text,
      startSec: idx * 0.25,
      endSec: (idx + 1) * 0.25,
    }));

    const { container } = render(
      <RetroGhostBubble
        bubbleWrapRef={createRef<HTMLDivElement>()}
        positioning="viewport"
        bubble={{
          id: 'b-long-sentence',
          variant: 'subtitle',
          text: sentence,
          tailSide: 'center',
          words,
          cueStartSec: 0,
          cueEndSec: 4,
          currentTimeSec: 3.5,
        }}
      />,
    );

    expect(screen.getByText('Kalau')).toBeInTheDocument();
    expect(screen.getByText('sehari-hari')).toBeInTheDocument();
    expect(screen.getByText('ini?')).toBeInTheDocument();

    const measureEl = container.querySelector('.max-w-\\[96vw\\]');
    expect(measureEl).not.toBeNull();
    expect(measureEl).toHaveClass('w-fit', 'min-w-[72px]');
  });
});
