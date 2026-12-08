'use client';

import { useRef } from 'react';
import { cn } from 'cn';
import {
  DEFAULT_DECOY_IDLE_TIMEOUT_MS,
  DEFAULT_FOG_COLOR,
  DEFAULT_GHOST_COLOR,
  DEFAULT_IDLE_MESSAGES,
  DEFAULT_SPOOF_MESSAGES,
  type RetroGhostMascotProps,
} from './constants';
import { RetroGhostBubble } from './RetroGhostBubble';
import { RetroGhostSpriteCanvas } from './RetroGhostSpriteCanvas';
import { useRetroGhostEngine } from './use-retro-ghost-engine';

/**
 * Reusable interactive 2.5D retro pixel ghost mascot.
 * Starts centered on its anchor slot, performs subtle idle micro-motion,
 * responds to desktop cursor and mobile thumb decoys before returning home,
 * and occasionally wanders across the viewport.
 */
export function RetroGhostMascot({
  color = DEFAULT_GHOST_COLOR,
  fogColorHex = DEFAULT_FOG_COLOR,
  decoyEnabled = true,
  wanderEnabled = true,
  soundEnabled = false,
  enableBubble = true,
  size,
  decoyIdleTimeoutMs = DEFAULT_DECOY_IDLE_TIMEOUT_MS,
  idleMessages = DEFAULT_IDLE_MESSAGES,
  spoofMessages = DEFAULT_SPOOF_MESSAGES,
  confinement = 'viewport',
  voiceReactive = false,
  voiceLevel = 0,
  elevatedOverlay = false,
  externalBubble,
  anchorRef,
  className,
  ariaLabel = 'Maskot hantu retro',
}: RetroGhostMascotProps) {
  const localAnchorRef = useRef<HTMLDivElement | null>(null);
  const resolvedAnchorRef = anchorRef ?? localAnchorRef;

  const engine = useRetroGhostEngine({
    color,
    fogColorHex,
    decoyEnabled,
    wanderEnabled,
    soundEnabled,
    enableBubble,
    size,
    decoyIdleTimeoutMs,
    idleMessages,
    spoofMessages,
    confinement,
    voiceReactive,
    voiceLevel,
    elevatedOverlay,
    externalBubble,
    anchorRef: resolvedAnchorRef,
  });

  const displayedBubble =
    externalBubble !== undefined
      ? externalBubble
        ? {
            id: externalBubble.id,
            text: externalBubble.text,
            variant: 'subtitle' as const,
            tailSide: engine.externalTailSide,
          }
        : null
      : engine.activeBubble;

  return (
    <>
      {anchorRef ? null : (
        <div
          ref={localAnchorRef}
          data-slot="retro-ghost-anchor"
          aria-hidden="true"
          className={cn(
            'pointer-events-none flex size-36 items-center justify-center sm:size-44',
            className,
          )}
        />
      )}

      <RetroGhostSpriteCanvas
        wrapperRef={engine.wrapperRef}
        canvasRef={engine.canvasRef}
        fxCanvasRef={engine.fxCanvasRef}
        trailWrapRefs={engine.trailWrapRefs}
        trailCanvasRefs={engine.trailCanvasRefs}
        streakRef={engine.streakRef}
        size={size}
        ariaLabel={ariaLabel}
      />

      <RetroGhostBubble
        bubble={displayedBubble}
        bubbleWrapRef={engine.bubbleWrapRef}
        onBubbleOpen={engine.handleBubbleOpen}
        onTypeChar={engine.handleTypeChar}
      />
    </>
  );
}
