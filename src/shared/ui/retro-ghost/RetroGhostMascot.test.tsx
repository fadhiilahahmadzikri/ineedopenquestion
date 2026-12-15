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
    const eyeCanvas = container.querySelector('[data-slot="retro-ghost-eye-fx"]');
    expect(eyeCanvas).toBeInTheDocument();
    expect(sprite.contains(eyeCanvas)).toBe(true);
    expect(container.querySelector('[data-slot="retro-ghost-front-bats"]')).toBeInTheDocument();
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

  it('keeps external SRT subtitles bridged continuously across short inter-cue pauses', async () => {
    const { buildGhostExternalBubble } = await import('./subtitle-bubble');
    const cues = [
      { index: 1, startSec: 0.2, endSec: 1.5, text: 'Halo selamat datang.' },
      { index: 2, startSec: 2.1, endSec: 3.4, text: 'Ceritakan pengalaman Anda.' },
    ];
    const bridged = buildGhostExternalBubble({
      cues,
      currentTimeSec: 1.78,
      fallbackText: 'Fallback',
      isPlaying: true,
    });
    expect(bridged?.text).toBe('Halo selamat datang.');
  });
});
