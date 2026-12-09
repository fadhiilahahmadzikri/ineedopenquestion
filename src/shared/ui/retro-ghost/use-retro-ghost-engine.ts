'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { FLUID_AMBIENT_LOBES, ambientAudioSource } from '@/shared/lib/voice';
import {
  DEFAULT_DECOY_IDLE_TIMEOUT_MS,
  DEFAULT_FOG_COLOR,
  DEFAULT_GHOST_COLOR,
  DEFAULT_GHOST_SIZE,
  DEFAULT_IDLE_MESSAGES,
  DEFAULT_SPOOF_MESSAGES,
  GRID_SIZE,
  type BubbleTailSide,
  type BubbleVariant,
  type ExternalGhostBubble,
  type RetroBubbleMeta,
  type RetroGhostConfinement,
  type RetroGhostPositioning,
  type RetroGhostSize,
} from './constants';
import { createInitialGhostState, stepGhostBehavior } from './ghost-behavior-stepper';
import { attachGhostWindowListeners } from './ghost-interaction-handlers';
import { renderGhostPixelFrame } from './ghost-sprite-renderer';
import {
  applyGhostDomTransforms,
  isOverlayDialogOpen,
  measureHomeAnchor,
  measureStripBounds,
  resolveBubbleTailSide,
  resolveGhostFrameSpace,
  type GhostStripBounds,
  type TrailSnapshot,
} from './motion-helpers';
import { buildRetroGhostPalette, clamp, hexToRgb, lerp } from './palette';
import {
  FX_PIXEL_RATIO,
  createSmokeFxState,
  spawnAnimeSmokeBurst,
  updateAndDrawAnimeSmoke,
} from './smoke-fx';
import { createRetroSoundEngine, type RetroSoundEngine } from './sound-engine';

export interface UseRetroGhostEngineOptions {
  color?: string;
  fogColorHex?: string;
  decoyEnabled?: boolean;
  wanderEnabled?: boolean;
  soundEnabled?: boolean;
  enableBubble?: boolean;
  size?: RetroGhostSize;
  decoyIdleTimeoutMs?: number;
  idleMessages?: readonly string[];
  spoofMessages?: readonly string[];
  confinement?: RetroGhostConfinement;
  voiceReactive?: boolean;
  voiceLevel?: number;
  positioning?: RetroGhostPositioning;
  elevatedOverlay?: boolean;
  externalBubble?: ExternalGhostBubble | null;
  anchorRef: RefObject<HTMLElement | null>;
  containerRef?: RefObject<HTMLElement | null>;
}

function resolveSpriteSizePx(size?: RetroGhostSize): number {
  const mediaVw = typeof window !== 'undefined' ? window.innerWidth : 900;
  return mediaVw >= 640
    ? (size?.desktop ?? DEFAULT_GHOST_SIZE.desktop)
    : (size?.mobile ?? DEFAULT_GHOST_SIZE.mobile);
}

/**
 * Orchestrates the 2.5D pixel sprite canvas, home-anchor centering, cursor/touch
 * decoy physics, vertical/horizontal motion blur, smoke FX, spoof lunges, and speech bubbles.
 */
export function useRetroGhostEngine({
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
  anchorRef,
  containerRef,
}: UseRetroGhostEngineOptions) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trailWrapRefs = useRef<(HTMLDivElement | null)[]>([]);
  const trailCanvasRefs = useRef<(HTMLCanvasElement | null)[]>([]);
  const streakRef = useRef<HTMLDivElement | null>(null);
  const bubbleWrapRef = useRef<HTMLDivElement | null>(null);

  const targetRgbRef = useRef(hexToRgb(color));
  const fogRgbRef = useRef(hexToRgb(fogColorHex));
  const decoyEnabledRef = useRef(decoyEnabled);
  const wanderEnabledRef = useRef(wanderEnabled);
  const soundEnabledRef = useRef(soundEnabled);
  const enableBubbleRef = useRef(enableBubble);
  const sizeRef = useRef(size);
  const idleTimeoutRef = useRef(decoyIdleTimeoutMs);
  const idleMessagesRef = useRef(idleMessages);
  const spoofMessagesRef = useRef(spoofMessages);
  const confinementRef = useRef(confinement);
  const voiceReactiveRef = useRef(voiceReactive);
  const voiceLevelRef = useRef(voiceLevel);
  const positioningRef = useRef(positioning);
  const elevatedOverlayRef = useRef(elevatedOverlay);
  const externalBubbleRef = useRef(externalBubble);
  const externalTailSideRef = useRef<BubbleTailSide>('center');

  const soundEngineRef = useRef<RetroSoundEngine | null>(null);
  const activeBubbleMetaRef = useRef<RetroBubbleMeta | null>(null);
  const [activeBubble, setActiveBubble] = useState<RetroBubbleMeta | null>(null);
  const [externalTailSide, setExternalTailSide] = useState<BubbleTailSide>('center');

  useEffect(() => {
    targetRgbRef.current = hexToRgb(color);
    fogRgbRef.current = hexToRgb(fogColorHex);
    decoyEnabledRef.current = decoyEnabled;
    wanderEnabledRef.current = wanderEnabled;
    soundEnabledRef.current = soundEnabled;
    sizeRef.current = size;
    idleTimeoutRef.current = decoyIdleTimeoutMs;
    idleMessagesRef.current = idleMessages;
    spoofMessagesRef.current = spoofMessages;
    confinementRef.current = confinement;
    voiceReactiveRef.current = voiceReactive;
    voiceLevelRef.current = voiceLevel;
    positioningRef.current = positioning;
    elevatedOverlayRef.current = elevatedOverlay;
    externalBubbleRef.current = externalBubble;
  }, [
    color,
    fogColorHex,
    decoyEnabled,
    wanderEnabled,
    soundEnabled,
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
  ]);

  useEffect(() => {
    enableBubbleRef.current = enableBubble;
    if (!enableBubble && activeBubbleMetaRef.current) {
      activeBubbleMetaRef.current = null;
      queueMicrotask(() => setActiveBubble(null));
    }
  }, [enableBubble]);

  const handleBubbleOpen = useCallback(() => {
    soundEngineRef.current?.playBubblePop(soundEnabledRef.current);
  }, []);

  const handleTypeChar = useCallback((charIndex: number) => {
    soundEngineRef.current?.playTypeBlip(soundEnabledRef.current, charIndex);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    const fxCanvas = fxCanvasRef.current;
    if (!canvas || !wrapper) return;

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const fxCtx = fxCanvas ? fxCanvas.getContext('2d', { alpha: true }) : null;
    const soundEngine = createRetroSoundEngine();
    soundEngineRef.current = soundEngine;

    let cachedSpace = resolveGhostFrameSpace(
      positioningRef.current === 'container' ? (containerRef?.current ?? null) : null,
    );
    const getSpace = () => cachedSpace;

    const refreshCachedSpace = () => {
      cachedSpace = resolveGhostFrameSpace(
        positioningRef.current === 'container' ? (containerRef?.current ?? null) : null,
      );
      return cachedSpace;
    };

    const resizeFxCanvas = () => {
      if (!fxCanvas || typeof window === 'undefined') return;
      const space = refreshCachedSpace();
      fxCanvas.width = Math.max(1, Math.ceil(space.vw / FX_PIXEL_RATIO));
      fxCanvas.height = Math.max(1, Math.ceil(space.vh / FX_PIXEL_RATIO));
    };
    resizeFxCanvas();

    const imageData = ctx.createImageData(GRID_SIZE, GRID_SIZE);
    const currentRgb: [number, number, number] = [...targetRgbRef.current];

    const initSpace = refreshCachedSpace();
    const initAnchor = measureHomeAnchor(
      anchorRef.current,
      initSpace.vw,
      initSpace.vh,
      initSpace.originX,
      initSpace.originY,
    );
    const state = createInitialGhostState(initAnchor.x, initAnchor.y);

    const trailHistory: TrailSnapshot[] = [];
    const fxState = createSmokeFxState();
    let bubbleCounter = 0;
    let stripBounds: GhostStripBounds | null =
      confinementRef.current === 'strip'
        ? measureStripBounds(
            anchorRef.current,
            initAnchor.x,
            initAnchor.y,
            resolveSpriteSizePx(sizeRef.current) / 2,
            initSpace.originX,
            initSpace.originY,
          )
        : null;

    if (stripBounds) {
      state.anchorX = (stripBounds.left + stripBounds.right) / 2;
      state.anchorY = stripBounds.centerY;
      state.posX = state.anchorX;
      state.posY = state.anchorY;
    }

    const updateHomeAnchor = () => {
      if (typeof window === 'undefined') return;
      const space = refreshCachedSpace();
      if (confinementRef.current === 'strip') {
        stripBounds = measureStripBounds(
          anchorRef.current,
          state.anchorX,
          state.anchorY,
          resolveSpriteSizePx(sizeRef.current) / 2,
          space.originX,
          space.originY,
        );
        state.anchorX = (stripBounds.left + stripBounds.right) / 2;
        state.anchorY = stripBounds.centerY;
        return;
      }
      stripBounds = null;
      const next = measureHomeAnchor(
        anchorRef.current,
        space.vw,
        space.vh,
        space.originX,
        space.originY,
      );
      state.anchorX = next.x;
      state.anchorY = next.y;
    };

    const clearBubble = () => {
      if (activeBubbleMetaRef.current) {
        activeBubbleMetaRef.current = null;
        setActiveBubble(null);
      }
      state.bubbleTimer = 0;
    };

    const spawnBubble = (variant: BubbleVariant = 'idle') => {
      if (!enableBubbleRef.current || externalBubbleRef.current !== undefined) return;
      const list = variant === 'spoof' ? spoofMessagesRef.current : idleMessagesRef.current;
      if (!list || list.length === 0) return;

      let idx = Math.floor(Math.random() * list.length);
      if (list.length > 1 && idx === state.lastMsgIdx) {
        idx = (idx + 1) % list.length;
      }
      state.lastMsgIdx = idx;

      const text = list[idx];
      if (!text) return;

      bubbleCounter += 1;
      const tailSide = resolveBubbleTailSide(state.posX, getSpace().vw);
      const nextMeta: RetroBubbleMeta = { id: bubbleCounter, text, variant, tailSide };
      activeBubbleMetaRef.current = nextMeta;
      setActiveBubble(nextMeta);
      state.bubbleTimer = variant === 'spoof' ? 1.85 : 3.0;
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateHomeAnchor) : null;
    if (anchorRef.current) {
      resizeObserver?.observe(anchorRef.current);
    }
    if (containerRef?.current) {
      resizeObserver?.observe(containerRef.current);
    }

    const detachWindowListeners = attachGhostWindowListeners({
      state,
      fxState,
      soundEngine,
      decoyEnabledRef,
      soundEnabledRef,
      confinementRef,
      getStripBounds: () => stripBounds,
      updateHomeAnchor,
      resizeFxCanvas,
      clearBubble,
      spawnBubble,
    });

    let rafId: number | null = null;
    let lastTime = performance.now();
    let elapsed = 0;
    let smoothedVoice = 0;
    let isInViewport = true;
    let isPageVisible = typeof document === 'undefined' || !document.hidden;

    const animate = (now: number) => {
      if (!isInViewport || !isPageVisible) {
        rafId = null;
        return;
      }
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      elapsed += dt;
      const space = cachedSpace;
      const vw = space.vw;
      const vh = space.vh;

      const goalRgb = targetRgbRef.current;
      const colorLerp = Math.min(1, dt * 8);
      currentRgb[0] = lerp(currentRgb[0], goalRgb[0], colorLerp);
      currentRgb[1] = lerp(currentRgb[1], goalRgb[1], colorLerp);
      currentRgb[2] = lerp(currentRgb[2], goalRgb[2], colorLerp);

      if (state.bubbleTimer > 0) {
        state.bubbleTimer -= dt;
        if (state.bubbleTimer <= 0) clearBubble();
      }

      const ambientEnergy =
        voiceReactiveRef.current && ambientAudioSource.isActive()
          ? ambientAudioSource.sample(FLUID_AMBIENT_LOBES, elapsed).rawEnergy
          : 0;
      const targetVoice = clamp(Math.max(voiceLevelRef.current, ambientEnergy), 0, 1);
      const voiceRate = targetVoice > smoothedVoice ? 6.5 : 3.2;
      smoothedVoice = lerp(smoothedVoice, targetVoice, Math.min(1, dt * voiceRate));

      const step = stepGhostBehavior({
        state,
        nowMs: now,
        dt,
        elapsed,
        vw,
        vh,
        decoyEnabled: decoyEnabledRef.current,
        wanderEnabled: wanderEnabledRef.current,
        idleTimeoutMs: idleTimeoutRef.current,
        overlayOpen: isOverlayDialogOpen() && !elevatedOverlayRef.current,
        stripBounds,
        voiceEnergy: smoothedVoice,
        effects: {
          onSpawnBubble: spawnBubble,
          onClearBubble: clearBubble,
          onPlayZip: () => soundEngine.playZip(soundEnabledRef.current),
          onPlayBounce: () => soundEngine.playBounce(soundEnabledRef.current),
          onPlaySpoofLunge: () => soundEngine.playSpoofLunge(soundEnabledRef.current),
          onSpawnSmoke: (ox, oy, dx, dy, depth, mode) =>
            spawnAnimeSmokeBurst(fxState, ox, oy, dx, dy, depth, mode),
        },
      });

      const clampedZ = clamp(state.posZ, -0.95, 1.15);
      const depthScale = Math.pow(2.05, clampedZ);
      const fogFactor = clampedZ < 0 ? clamp(-clampedZ * 0.42, 0, 0.42) : 0;

      const palette = buildRetroGhostPalette(currentRgb, fogRgbRef.current, fogFactor);
      const spritePx = resolveSpriteSizePx(sizeRef.current);
      const floatBob =
        Math.sin(elapsed * 1.55) * (2.0 + smoothedVoice * 0.65) +
        Math.abs(Math.sin(elapsed * 0.95)) * 0.8;
      const bobOffset = floatBob + step.rightHopPx * 0.18;

      renderGhostPixelFrame(ctx, imageData, {
        t: elapsed,
        bobOffset,
        trailX: clamp(-state.smoothVelX * 0.018, -11.5, 11.5),
        flareVert: clamp(-state.smoothVelY * 0.008, -3.5, 4.0) + smoothedVoice * 0.55,
        gazeYaw: state.currentGazeYaw,
        gazePitch: state.currentGazePitch,
        blinkScaleY: step.blinkScaleY,
        eyeWideFactor: step.eyeWideFactor,
        voiceEnergy: smoothedVoice,
        palette,
      });

      const currentTailSide = resolveBubbleTailSide(state.posX, vw);
      if (currentTailSide !== externalTailSideRef.current) {
        externalTailSideRef.current = currentTailSide;
        if (externalBubbleRef.current) {
          setExternalTailSide(currentTailSide);
        }
      }
      const extBubble = externalBubbleRef.current;
      const renderBubbleMeta: RetroBubbleMeta | null =
        extBubble !== undefined
          ? extBubble
            ? {
                id: extBubble.id,
                text: extBubble.text,
                variant: 'subtitle',
                tailSide: currentTailSide,
                cueStartSec: extBubble.cueStartSec,
                cueEndSec: extBubble.cueEndSec,
                words: extBubble.words,
                currentTimeSec: extBubble.currentTimeSec,
              }
            : null
          : activeBubbleMetaRef.current;

      applyGhostDomTransforms({
        state,
        step,
        clampedZ,
        depthScale,
        vw,
        vh,
        wrapper,
        canvas,
        trailWraps: trailWrapRefs.current,
        trailCanvases: trailCanvasRefs.current,
        trailHistory,
        streakEl: streakRef.current,
        bubbleWrapEl: bubbleWrapRef.current,
        activeBubbleMeta: renderBubbleMeta,
        elevatedOverlay: elevatedOverlayRef.current,
        spritePx,
        bobOffset,
        isContained: space.isContained,
      });

      updateAndDrawAnimeSmoke(fxState, fxCtx, fxCanvas, dt);
    };

    const stopRaf = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const startRaf = () => {
      if (rafId !== null || !isInViewport || !isPageVisible) return;
      lastTime = performance.now();
      rafId = requestAnimationFrame(animate);
    };

    const visibilityTarget = containerRef?.current;
    const intersectionObserver =
      positioningRef.current === 'container' &&
      visibilityTarget &&
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              if (!entry) return;
              isInViewport = entry.isIntersecting;
              if (isInViewport && isPageVisible) {
                refreshCachedSpace();
                updateHomeAnchor();
                startRaf();
              } else {
                stopRaf();
              }
            },
            { threshold: 0.02 },
          )
        : null;
    if (visibilityTarget) {
      intersectionObserver?.observe(visibilityTarget);
    }

    const handleVisibilityChange = () => {
      isPageVisible = !document.hidden;
      if (isInViewport && isPageVisible) {
        startRaf();
      } else {
        stopRaf();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    startRaf();

    return () => {
      stopRaf();
      intersectionObserver?.disconnect();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resizeObserver?.disconnect();
      detachWindowListeners();
      soundEngine.dispose();
      soundEngineRef.current = null;
    };
  }, [anchorRef, containerRef]);

  return {
    wrapperRef,
    canvasRef,
    fxCanvasRef,
    trailWrapRefs,
    trailCanvasRefs,
    streakRef,
    bubbleWrapRef,
    activeBubble,
    externalTailSide,
    handleBubbleOpen,
    handleTypeChar,
  };
}
