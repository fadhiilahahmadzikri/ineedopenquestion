'use client';

import type { CSSProperties, RefObject } from 'react';
import { cn } from 'cn';
import {
  DEFAULT_GHOST_SIZE,
  GRID_SIZE,
  TRAIL_COUNT,
  type RetroGhostPositioning,
  type RetroGhostSize,
} from './constants';

interface RetroGhostSpriteCanvasProps {
  wrapperRef: RefObject<HTMLDivElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  fxCanvasRef: RefObject<HTMLCanvasElement | null>;
  trailWrapRefs: RefObject<(HTMLDivElement | null)[]>;
  trailCanvasRefs: RefObject<(HTMLCanvasElement | null)[]>;
  streakRef: RefObject<HTMLDivElement | null>;
  size?: RetroGhostSize;
  positioning?: RetroGhostPositioning;
  ariaLabel: string;
}

/**
 * Renders the pixel smoke FX overlay, motion-blur afterimage trails, snap-dash
 * speedline streak, and primary animated sprite canvas matching POC DOM topology.
 */
export function RetroGhostSpriteCanvas({
  wrapperRef,
  canvasRef,
  fxCanvasRef,
  trailWrapRefs,
  trailCanvasRefs,
  streakRef,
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
        aria-hidden="true"
        className={cn('pointer-events-none inset-0 z-10 h-full w-full', posClass)}
        style={{ imageRendering: 'pixelated' }}
      />

      {Array.from({ length: TRAIL_COUNT }).map((_, i) => (
        <div
          key={`ghost-trail-${i}`}
          ref={(el) => {
            trailWrapRefs.current[i] = el;
          }}
          style={{ ...boxVars, transformOrigin: '50% 62%' }}
          className={cn(
            'retro-ghost-box pointer-events-none top-0 left-0 z-10 opacity-0 will-change-transform select-none',
            posClass,
          )}
          aria-hidden="true"
        >
          <canvas
            ref={(el) => {
              trailCanvasRefs.current[i] = el;
            }}
            width={GRID_SIZE}
            height={GRID_SIZE}
            className="h-full w-full"
            style={{ imageRendering: 'pixelated' }}
          />
        </div>
      ))}

      <div
        ref={streakRef}
        aria-hidden="true"
        className={cn(
          'pointer-events-none top-0 left-0 z-10 -mt-[1.5px] h-[3px] w-[86px] opacity-0 will-change-transform',
          posClass,
        )}
        style={{
          background:
            'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(210,220,255,0.75) 55%, rgba(255,255,255,0.95) 100%)',
          transformOrigin: '100% 50%',
        }}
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
