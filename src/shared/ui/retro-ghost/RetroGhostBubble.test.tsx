import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  BUBBLE_TAIL_HEIGHT,
  buildUnifiedBubbleSvgPath,
  resolveBubbleTipRatioX,
} from './bubble-mask';
import {
  computeBubbleTransform,
  computeGhostCrownScreenY,
  resolveBubbleTailSide,
} from './motion-helpers';
import { RetroGhostBubble } from './RetroGhostBubble';

describe('RetroGhostBubble steady unified SVG contour & audio-synced subtitles', () => {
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
    expect(container.querySelector('.retro-bubble-float')).toBeNull();

    const svgContour = container.querySelector('[data-slot="retro-bubble-contour"]');
    const svgPath = container.querySelector('[data-slot="retro-bubble-path"]');
    expect(svgContour).not.toBeNull();
    expect(svgPath).not.toBeNull();
    expect(container.querySelectorAll('canvas')).toHaveLength(0);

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

  it('generates a unified single-path SVG contour integrating body and pointer cleanly', () => {
    expect(resolveBubbleTailSide(200, 400)).toBe('center');
    expect(resolveBubbleTailSide(60, 400)).toBe('left');
    expect(resolveBubbleTailSide(340, 400)).toBe('right');
    expect(resolveBubbleTipRatioX('center')).toBe(0.44);

    const leftContour = buildUnifiedBubbleSvgPath({ width: 160, height: 48, tailSide: 'left' });
    const rightContour = buildUnifiedBubbleSvgPath({ width: 160, height: 48, tailSide: 'right' });
    expect(leftContour.pathD.startsWith('M ')).toBe(true);
    expect(leftContour.pathD.endsWith(' Z')).toBe(true);
    expect(leftContour.tipX).toBeLessThan(rightContour.tipX);
    expect(leftContour.svgHeight).toBe(48 + BUBBLE_TAIL_HEIGHT + 6);

    const crownY = computeGhostCrownScreenY({
      renderY: 208,
      spritePx: 180,
      scaleY: 1,
      bobOffset: 0,
    });
    const hugWidth = 148;
    const hugHeight = 76;
    const layout = computeBubbleTransform({
      posX: 200,
      crownScreenY: crownY,
      clampedZ: 0,
      depthScale: 1,
      tailSide: 'center',
      tipRatioX: resolveBubbleTipRatioX('center'),
      vw: 400,
      vh: 304,
      isContained: true,
      bubbleWidth: hugWidth,
      bubbleHeight: hugHeight,
    });

    const match = layout.transform.match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px,\s*0\)/);
    expect(match).not.toBeNull();
    const finalBx = Number(match![1]);
    const finalBy = Number(match![2]);

    expect(finalBx + hugWidth * 0.44).toBeCloseTo(200, 1);
    expect(finalBy + hugHeight).toBeCloseTo(crownY + 2.5, 1);
  });

  it('uses fluid 96vw HUG sizing without width locking and fits full sentences on one subtitle page', () => {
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
    expect(measureEl?.parentElement).not.toHaveAttribute('style');

    const mobileClamped = computeBubbleTransform({
      posX: 180,
      crownScreenY: 160,
      clampedZ: 0,
      depthScale: 1,
      tailSide: 'center',
      tipRatioX: 0.44,
      vw: 360,
      vh: 720,
      bubbleWidth: 345,
      bubbleHeight: 52,
    });
    const clampedMatch = mobileClamped.transform.match(/translate3d\(([-\d.]+)px,/);
    expect(clampedMatch).not.toBeNull();
    expect(Number(clampedMatch![1])).toBeGreaterThanOrEqual(7);
  });
});
