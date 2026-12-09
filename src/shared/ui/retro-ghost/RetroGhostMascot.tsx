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
 * Reusable interactive 2.5D retro pixel ghost mascot with cartoon SecondOrderDynamics
 * physics, live vocal lip-sync, facial expressions, and Bayer 2x2 dithered bubbles.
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
  positioning = 'viewport',
  elevatedOverlay = false,
  externalBubble,
  emotion = 'auto',
  waitingSleep = false,
  allowLegacyAndMouthlessVariations = true,
  anchorRef,
  className,
  ariaLabel = 'Maskot hantu retro',
}: RetroGhostMascotProps) {
  const localAnchorRef = useRef<HTMLDivElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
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
    positioning,
    elevatedOverlay,
    externalBubble,
    emotion,
    waitingSleep,
    allowLegacyAndMouthlessVariations,
    anchorRef: resolvedAnchorRef,
    containerRef: stageContainerRef,
  });

  const displayedBubble =
    externalBubble !== undefined
      ? externalBubble
        ? {
            id: externalBubble.id,
            text: externalBubble.text,
            variant: 'subtitle' as const,
            tailSide: 'center' as const,
            cueStartSec: externalBubble.cueStartSec,
            cueEndSec: externalBubble.cueEndSec,
            words: externalBubble.words,
            currentTimeSec: externalBubble.currentTimeSec,
          }
        : null
      : engine.activeBubble;

  const overlayNodes = (
    <>
      <RetroGhostSpriteCanvas
        wrapperRef={engine.wrapperRef}
        canvasRef={engine.canvasRef}
        fxCanvasRef={engine.fxCanvasRef}
        blurCanvasRef={engine.blurCanvasRef}
        size={size}
        positioning={positioning}
        ariaLabel={ariaLabel}
      />

      <RetroGhostBubble
        bubble={displayedBubble}
        bubbleWrapRef={engine.bubbleWrapRef}
        tipOffsetRef={engine.tipOffsetRef}
        positioning={positioning}
        emotion={engine.activeEmotion}
        onBubbleOpen={engine.handleBubbleOpen}
        onTypeChar={engine.handleTypeChar}
        onTypingViseme={engine.handleTypingViseme}
      />
    </>
  );

  if (positioning === 'container') {
    return (
      <div
        ref={stageContainerRef}
        data-slot="retro-ghost-stage"
        className={cn(
          'relative flex h-64 w-full items-end justify-center pb-2 select-none',
          className,
        )}
      >
        {anchorRef ? null : (
          <div
            ref={localAnchorRef}
            data-slot="retro-ghost-anchor"
            aria-hidden="true"
            className="pointer-events-none flex h-44 w-full max-w-sm items-center justify-center"
          />
        )}
        {overlayNodes}
      </div>
    );
  }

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
      {overlayNodes}
    </>
  );
}
