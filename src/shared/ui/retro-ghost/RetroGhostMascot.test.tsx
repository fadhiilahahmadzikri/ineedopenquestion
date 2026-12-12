import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DEFAULT_MASCOT_CONFIG } from '@/shared/config';
import { StudioMascotConfigProvider } from './mascot-studio-context';
import { RetroGhostMascot } from './RetroGhostMascot';

describe('RetroGhostMascot', () => {
  it('renders the standalone mascot with layered canvases and zero inline POC controls', () => {
    const { container } = render(
      <StudioMascotConfigProvider initialConfig={DEFAULT_MASCOT_CONFIG}>
        <RetroGhostMascot />
      </StudioMascotConfigProvider>,
    );

    const sprite = screen.getByRole('img', { name: 'Maskot hantu retro' });
    expect(sprite).toBeInTheDocument();
    expect(sprite).toHaveClass('retro-ghost-box');
    expect(container.querySelectorAll('.retro-ghost-box')).toHaveLength(1);
    expect(container.querySelector('[data-slot="retro-ghost-fx"]')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="retro-ghost-blur"]')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="retro-ghost-eye-fx"]')).toBeInTheDocument();
    expect(container.querySelector('[data-slot="retro-ghost-anchor"]')).toBeInTheDocument();
    expect(container.querySelector('[data-ghost-ui="true"]')).toBeNull();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('supports optional configurable props and external anchorRef cleanly', () => {
    const externalAnchor = createRef<HTMLDivElement>();
    const { container, unmount } = render(
      <>
        <div ref={externalAnchor} data-testid="custom-anchor" />
        <RetroGhostMascot
          anchorRef={externalAnchor}
          color="#CDE7FF"
          decoyEnabled={false}
          wanderEnabled={false}
          soundEnabled={false}
          enableBubble={false}
          size={{ mobile: 200, desktop: 260 }}
          ariaLabel="Maskot kustom"
        />
      </>,
    );

    expect(screen.getByRole('img', { name: 'Maskot kustom' })).toBeInTheDocument();
    expect(container.querySelector('[data-slot="retro-ghost-anchor"]')).toBeNull();
    expect(() => unmount()).not.toThrow();
  });
});
