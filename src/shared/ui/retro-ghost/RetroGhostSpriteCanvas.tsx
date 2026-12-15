import type { CSSProperties, RefObject } from 'react';
import { cn } from '@/shared/lib/utils';
import { DEFAULT_GHOST_SIZE, type RetroGhostPositioning, type RetroGhostSize } from './constants';
import { EYE_FX_CANVAS_PX } from './ghost-eye-overlay-renderer';

interface RetroGhostSpriteCanvasProps {
  wrapperRef: RefObject<HTMLDivElement | null>;
  canvasRef: RefObject<HTMLCanvasElement | null>;
  fxCanvasRef: RefObject<HTMLCanvasElement | null>;
  blurCanvasRef: RefObject<HTMLCanvasElement | null>;
  eyeGlowCanvasRef: RefObject<HTMLCanvasElement | null>;
  frontBatsCanvasRef?: RefObject<HTMLCanvasElement | null>;
  size?: RetroGhostSize;
  positioning?: RetroGhostPositioning;
  elevatedOverlay?: boolean;
  ariaLabel: string;
}

export function RetroGhostSpriteCanvas({
  wrapperRef,
  canvasRef,
  fxCanvasRef,
  blurCanvasRef,
  eyeGlowCanvasRef,
  frontBatsCanvasRef,
  size,
  positioning = 'viewport',
  elevatedOverlay = false,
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
        style={{ ...boxVars, transformOrigin: '50% 50%' }}
        className={cn(
          'retro-ghost-box pointer-events-none top-0 left-0 z-20 will-change-transform select-none',
          posClass,
        )}
      >
        <canvas
          ref={canvasRef}
          width={128}
          height={128}
          className="h-full w-full"
          style={{ imageRendering: 'pixelated' }}
        />

        {/* Eyes sit inside wrapperRef so body, mouth, and eyes share one CSS compositor transform. */}
        <canvas
          ref={eyeGlowCanvasRef}
          data-slot="retro-ghost-eye-fx"
          aria-hidden="true"
          width={EYE_FX_CANVAS_PX}
          height={EYE_FX_CANVAS_PX}
          className="pointer-events-none absolute -inset-[25%] h-[150%] w-[150%]"
        />
      </div>

      {frontBatsCanvasRef ? (
        <canvas
          ref={frontBatsCanvasRef}
          data-slot="retro-ghost-front-bats"
          aria-hidden="true"
          className={cn(
            'pointer-events-none inset-0 h-full w-full',
            posClass,
            elevatedOverlay ? 'z-[56]' : 'z-[26]',
          )}
        />
      ) : null}
    </>
  );
}
