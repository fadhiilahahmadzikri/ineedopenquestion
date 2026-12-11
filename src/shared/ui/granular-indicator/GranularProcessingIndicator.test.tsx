import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GranularProcessingIndicator } from './GranularProcessingIndicator';

function stubPrefersReducedMotion(matches: boolean): () => void {
  const original = window.matchMedia;
  window.matchMedia = vi.fn().mockReturnValue({
    matches,
    media: '(prefers-reduced-motion: reduce)',
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }) as unknown as typeof window.matchMedia;
  return () => {
    window.matchMedia = original;
  };
}

describe('GranularProcessingIndicator Atomic module', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });
  it('supports bare shelter="none", round (37-LED) vs square (49-LED) matrices, and screen-reader status copy', () => {
    const { container, rerender } = render(
      <GranularProcessingIndicator
        variant="orbital-breath"
        shelter="none"
        matrixShape="round"
        messages="Memproses audio"
      />,
    );

    const shelter = container.querySelector('[data-slot="granular-shelter"]') as HTMLElement;
    expect(shelter).toHaveAttribute('data-shelter', 'none');
    expect(shelter).toHaveAttribute('role', 'status');
    expect(container.querySelector('[data-slot="granular-corner-shader"]')).toBeNull();
    expect(screen.getByText('Memproses audio')).toBeInTheDocument();

    const matrix = container.querySelector('[data-slot="granular-matrix"]') as HTMLElement;
    expect(matrix).toHaveAttribute('data-shape', 'round');
    expect(matrix.querySelectorAll('.opacity-0')).toHaveLength(12);

    rerender(
      <GranularProcessingIndicator
        variant="equalizer-pulse"
        shelter="none"
        matrixShape="square"
        messages={['Menyaring', 'Memproses']}
      />,
    );

    const squareMatrix = container.querySelector('[data-slot="granular-matrix"]') as HTMLElement;
    expect(squareMatrix).toHaveAttribute('data-shape', 'square');
    expect(squareMatrix.querySelectorAll('.opacity-0')).toHaveLength(0);
  });

  it('renders borderless pill shelter with configurable corner shader and interactive button mode', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    const { container } = render(
      <GranularProcessingIndicator
        variant="lunar-eclipse"
        shelter="pill"
        shaderCorner="top-right"
        shaderIntensity={0.28}
        messages="Sinkronisasi"
        ariaLabel="Status sinkronisasi"
        onClick={onClick}
      />,
    );

    const button = screen.getByRole('button', { name: 'Status sinkronisasi' });
    expect(button).toHaveAttribute('data-shelter', 'pill');
    expect(button.style.borderWidth).toBe('');
    expect(button.style.borderStyle).toBe('');

    const shader = container.querySelector('[data-slot="granular-corner-shader"]') as HTMLElement;
    expect(shader).not.toBeNull();
    expect(shader).toHaveAttribute('data-shader-corner', 'top-right');
    expect(shader.style.backgroundImage).toContain('100% 0%');

    await user.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('animates LED pixels at full speed when prefers-reduced-motion matches under default policy="ignore" and stops when policy="stop"', () => {
    vi.useFakeTimers();
    const restoreMatchMedia = stubPrefersReducedMotion(true);

    try {
      const { container, rerender, unmount } = render(
        <GranularProcessingIndicator
          variant="orbital-breath"
          shelter="none"
          matrixShape="square"
          messages={['Memproses audio']}
        />,
      );

      const matrix = container.querySelector('[data-slot="granular-matrix"]') as HTMLElement;
      const dots = Array.from(matrix.querySelectorAll('span')) as HTMLSpanElement[];
      expect(dots).toHaveLength(49);

      const initialColors = dots.map((dot) => dot.style.backgroundColor);

      act(() => {
        vi.advanceTimersByTime(600);
      });

      const midColors = dots.map((dot) => dot.style.backgroundColor);
      expect(midColors).not.toEqual(initialColors);

      // Re-rendering with a fresh inline messages array must not reset or halt the RAF loop
      rerender(
        <GranularProcessingIndicator
          variant="orbital-breath"
          shelter="none"
          matrixShape="square"
          messages={['Memproses audio']}
        />,
      );

      act(() => {
        vi.advanceTimersByTime(600);
      });

      const laterColors = dots.map((dot) => dot.style.backgroundColor);
      expect(laterColors).not.toEqual(midColors);
      unmount();

      const rafSpy = vi.spyOn(window, 'requestAnimationFrame');
      render(
        <GranularProcessingIndicator
          variant="orbital-breath"
          shelter="none"
          reducedMotionPolicy="stop"
          messages="Memproses audio"
        />,
      );
      expect(rafSpy).not.toHaveBeenCalled();
    } finally {
      restoreMatchMedia();
    }
  });
});
