import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
});
