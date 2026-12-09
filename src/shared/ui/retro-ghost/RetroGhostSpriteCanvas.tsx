'use client';

import type { CSSProperties, RefObject } from 'react';
import { cn } from 'cn';
import {
  DEFAULT_GHOST_SIZE,
  GRID_SIZE,
  type RetroGhostPositioning,
  type RetroGhostSize,
} from './constants';

interface RetroGhostSpriteCanvasProps {
  wrapperRef: RefObject<HTMLDivElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  fxCanvasRef: RefObject<HTMLCanvasElement | null>;
  blurCanvasRef: RefObject<HTMLCanvasElement | null>;
  size?: RetroGhostSize;
  positioning?: RetroGhostPositioning;
  ariaLabel: string;
}

/**
 * Renders the cel-shaded smoke FX overlay, sub-frame interpolated motion-blur canvas,
 * and primary 128x128 animated sprite canvas.
 */
export function RetroGhostSpriteCanvas({
  wrapperRef,
  canvasRef,
  fxCanvasRef,
  blurCanvasRef,
  size,
  positioning = 'viewport',
  ariaLabel,
}: RetroGhostSpriteCanvasProps) {
  const posClass = positioning === 'container' ? 'absolute' : 'fixed';
  const mobilePx = size?.mobile ?? DEFAULT_GHOST_SIZE.mobile;
  const desktopPx = size?.desktop ?? DEFAULT_GHOST_SIZE.desktop;
  const boxVars = {
    '--ghost-mobile': `${mobilePx}px`,
    '--ghost-desktop': `${desktopPx}px`,
  } as CSSProperties;

  return (
    <>
      <canvas
        ref={fxCanvasRef}
        data-slot="retro-ghost-fx"
        aria-hidden="true"
        className={cn('pointer-events-none inset-0 z-10 h-full w-full', posClass)}
        style={{ imageRendering: 'pixelated' }}
      />

      <canvas
        ref={blurCanvasRef}
        data-slot="retro-ghost-blur"
        aria-hidden="true"
        className={cn('pointer-events-none inset-0 z-[15] h-full w-full', posClass)}
        style={{ imageRendering: 'pixelated' }}
      />

      <div
        ref={wrapperRef}
        role="img"
        aria-label={ariaLabel}
        style={{ ...boxVars, transformOrigin: '50% 62%' }}
        className={cn(
          'retro-ghost-box pointer-events-none top-0 left-0 z-20 will-change-transform select-none',
          posClass,
        )}
      >
        <canvas
          ref={canvasRef}
          width={GRID_SIZE}
          height={GRID_SIZE}
          className="h-full w-full"
          style={{ imageRendering: 'pixelated' }}
        />
      </div>
    </>
  );
}
