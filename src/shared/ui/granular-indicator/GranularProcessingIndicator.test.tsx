import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { GranularProcessingIndicator } from './GranularProcessingIndicator';

describe('GranularProcessingIndicator Atomic module', () => {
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
});
