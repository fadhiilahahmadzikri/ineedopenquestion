'use client';

import { useRef } from 'react';
import { cn } from '@/shared/lib/utils';
import {
  DEFAULT_DECOY_IDLE_TIMEOUT_MS,
  DEFAULT_FOG_COLOR,
  type RetroBubbleMeta,
  type RetroGhostMascotProps,
} from './constants';
import { RetroGhostBubble } from './RetroGhostBubble';
import { RetroGhostSpriteCanvas } from './RetroGhostSpriteCanvas';
import { useRetroGhostEngine } from './use-retro-ghost-engine';

export function RetroGhostMascot({
  color,
  fogColorHex = DEFAULT_FOG_COLOR,
  decoyEnabled,
  wanderEnabled,
  soundEnabled,
  enableBubble = true,
  size,
  decoyIdleTimeoutMs = DEFAULT_DECOY_IDLE_TIMEOUT_MS,
  confinement = 'viewport',
  voiceReactive = false,
  voiceLevel = 0,
  positioning = 'viewport',
  elevatedOverlay = false,
  externalBubble,
  eyeStyle,
  idleMessages,
  waitingSleep = false,
  configOverride,
  audioAnalyserRef,
  externalCommandRef,
  manualVowel = null,
  onLiveViseme,
  onConfigPatch,
  anchorRef,
  className,
  ariaLabel = 'Maskot hantu retro',
}: RetroGhostMascotProps & { className?: string }) {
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
    confinement,
    voiceReactive,
    voiceLevel,
    positioning,
    elevatedOverlay,
    externalBubble,
    eyeStyle,
    idleMessages,
    waitingSleep,
    configOverride,
    audioAnalyserRef,
    externalCommandRef,
    manualVowel,
    onLiveViseme,
    onConfigPatch,
    anchorRef: resolvedAnchorRef,
    containerRef: stageContainerRef,
  });

  const studio = engine.resolvedStudioConfig;
  const resolvedBubbleAuraColor =
    engine.activeEmotion === 'angry' && studio.angryAuraColor !== 'auto'
      ? studio.angryAuraColor
      : studio.auraColor;

  const displayedBubble: RetroBubbleMeta | null =
    externalBubble !== undefined
      ? externalBubble
        ? {
            id: externalBubble.id,
            text: externalBubble.text,
            variant: 'subtitle',
            emotion: engine.activeEmotion,
            auraColor: resolvedBubbleAuraColor,
            angryBubbleColor: studio.angryBubbleColor,
            angryBubbleTextColor: studio.angryBubbleTextColor,
            darkVoidColor: studio.darkVoidColor,
            tailSide: 'center',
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
        eyeGlowCanvasRef={engine.eyeGlowCanvasRef}
        size={size}
        positioning={positioning}
        elevatedOverlay={elevatedOverlay}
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
