import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { RETRO_BUBBLE_MASKS, resolveBubbleTipRatioX } from './bubble-mask';
import { BUBBLE_DIMENSIONS, BUBBLE_W } from './constants';
import {
  computeBubbleTransform,
  computeGhostCrownScreenY,
  resolveBubbleTailSide,
} from './motion-helpers';
import { RetroGhostBubble } from './RetroGhostBubble';

describe('RetroGhostBubble kinetic audio-synced subtitles', () => {
  it('reveals spoken words progressively in font-sans matching audio currentTimeSec', () => {
    const wrapRef = createRef<HTMLDivElement>();
    const words = [
      { text: 'Halo', startSec: 0.0, endSec: 0.4 },
      { text: 'nama', startSec: 0.5, endSec: 0.9 },
      { text: 'kamu', startSec: 1.0, endSec: 1.4 },
      { text: 'siapa?', startSec: 1.5, endSec: 2.0 },
    ];

    const { rerender } = render(
      <RetroGhostBubble
        bubbleWrapRef={wrapRef}
        bubble={{
          id: 1,
          text: 'Halo nama kamu siapa?',
          variant: 'subtitle',
          tailSide: 'left',
          words,
          currentTimeSec: 0.1,
        }}
      />,
    );

    expect(screen.getByText('Halo')).toBeInTheDocument();
    expect(screen.queryByText('nama')).not.toBeInTheDocument();
    expect(screen.queryByText('siapa?')).not.toBeInTheDocument();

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

  it('centers speech tail dead-on the mascot head crown without modal-edge left drift', () => {
    expect(resolveBubbleTailSide(200, 400)).toBe('center');
    expect(resolveBubbleTailSide(60, 400)).toBe('left');
    expect(resolveBubbleTailSide(340, 400)).toBe('right');
    expect(resolveBubbleTipRatioX('center')).toBe(0.5);

    // Centered tail pixels fill symmetrically around x = 55..56 with border at row 48.
    expect(RETRO_BUBBLE_MASKS.center.fill[47 * BUBBLE_W + 55]).toBe(1);
    expect(RETRO_BUBBLE_MASKS.center.fill[47 * BUBBLE_W + 56]).toBe(1);
    expect(RETRO_BUBBLE_MASKS.center.border[48 * BUBBLE_W + 55]).toBe(1);
    expect(RETRO_BUBBLE_MASKS.center.border[48 * BUBBLE_W + 56]).toBe(1);

    const crownY = computeGhostCrownScreenY({
      renderY: 208,
      spritePx: 180,
      scaleY: 1,
      bobOffset: 0,
    });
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
    });

    const match = layout.transform.match(/translate3d\(([-\d.]+)px,\s*([-\d.]+)px,\s*0\)/);
    expect(match).not.toBeNull();
    const finalBx = Number(match![1]);
    const finalBy = Number(match![2]);

    expect(finalBx + BUBBLE_DIMENSIONS.mobile.width * 0.5).toBeCloseTo(200, 1);
    expect(finalBy + BUBBLE_DIMENSIONS.mobile.height).toBeCloseTo(crownY + 2.5, 1);
  });
});
