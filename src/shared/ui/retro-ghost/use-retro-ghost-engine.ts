'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { FLUID_AMBIENT_LOBES, ambientAudioSource } from '@/shared/lib/voice';
import {
  DEFAULT_DECOY_IDLE_TIMEOUT_MS,
  DEFAULT_FOG_COLOR,
  DEFAULT_GHOST_COLOR,
  DEFAULT_IDLE_MESSAGES,
  DEFAULT_SPOOF_MESSAGES,
  GRID_SIZE,
  type BubbleVariant,
  type RetroBubbleMeta,
  type RetroGhostConfinement,
} from './constants';
import {
  createInitialGhostState,
  stepGhostBehavior,
  triggerSpoofSequence,
} from './ghost-behavior-stepper';
import { renderGhostPixelFrame } from './ghost-sprite-renderer';
import {
  applyGhostDomTransforms,
  isInteractiveGhostUiTarget,
  isOverlayDialogOpen,
  measureHomeAnchor,
  measureStripBounds,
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
  decoyIdleTimeoutMs?: number;
  idleMessages?: readonly string[];
  spoofMessages?: readonly string[];
  confinement?: RetroGhostConfinement;
  voiceReactive?: boolean;
  voiceLevel?: number;
  elevatedOverlay?: boolean;
  anchorRef: RefObject<HTMLElement | null>;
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
  decoyIdleTimeoutMs = DEFAULT_DECOY_IDLE_TIMEOUT_MS,
  idleMessages = DEFAULT_IDLE_MESSAGES,
  spoofMessages = DEFAULT_SPOOF_MESSAGES,
  confinement = 'viewport',
  voiceReactive = false,
  voiceLevel = 0,
  elevatedOverlay = false,
  anchorRef,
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
  const idleTimeoutRef = useRef(decoyIdleTimeoutMs);
  const idleMessagesRef = useRef(idleMessages);
  const spoofMessagesRef = useRef(spoofMessages);
  const confinementRef = useRef(confinement);
  const voiceReactiveRef = useRef(voiceReactive);
  const voiceLevelRef = useRef(voiceLevel);
  const elevatedOverlayRef = useRef(elevatedOverlay);

  const soundEngineRef = useRef<RetroSoundEngine | null>(null);
  const activeBubbleMetaRef = useRef<RetroBubbleMeta | null>(null);
  const [activeBubble, setActiveBubble] = useState<RetroBubbleMeta | null>(null);

  useEffect(() => {
    targetRgbRef.current = hexToRgb(color);
  }, [color]);

  useEffect(() => {
    fogRgbRef.current = hexToRgb(fogColorHex);
  }, [fogColorHex]);

  useEffect(() => {
    decoyEnabledRef.current = decoyEnabled;
  }, [decoyEnabled]);

  useEffect(() => {
    wanderEnabledRef.current = wanderEnabled;
  }, [wanderEnabled]);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    enableBubbleRef.current = enableBubble;
    if (!enableBubble && activeBubbleMetaRef.current) {
      activeBubbleMetaRef.current = null;
      queueMicrotask(() => setActiveBubble(null));
    }
  }, [enableBubble]);

  useEffect(() => {
    idleTimeoutRef.current = decoyIdleTimeoutMs;
  }, [decoyIdleTimeoutMs]);

  useEffect(() => {
    idleMessagesRef.current = idleMessages;
    spoofMessagesRef.current = spoofMessages;
  }, [idleMessages, spoofMessages]);

  useEffect(() => {
    confinementRef.current = confinement;
    voiceReactiveRef.current = voiceReactive;
    voiceLevelRef.current = voiceLevel;
    elevatedOverlayRef.current = elevatedOverlay;
  }, [confinement, voiceReactive, voiceLevel, elevatedOverlay]);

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

    const resizeFxCanvas = () => {
      if (!fxCanvas || typeof window === 'undefined') return;
      fxCanvas.width = Math.max(1, Math.ceil(window.innerWidth / FX_PIXEL_RATIO));
      fxCanvas.height = Math.max(1, Math.ceil(window.innerHeight / FX_PIXEL_RATIO));
    };
    resizeFxCanvas();

    const imageData = ctx.createImageData(GRID_SIZE, GRID_SIZE);
    const currentRgb: [number, number, number] = [...targetRgbRef.current];

    const initW = typeof window !== 'undefined' ? window.innerWidth : 900;
    const initH = typeof window !== 'undefined' ? window.innerHeight : 640;
    const initAnchor = measureHomeAnchor(anchorRef.current, initW, initH);
    const state = createInitialGhostState(initAnchor.x, initAnchor.y);

    const trailHistory: TrailSnapshot[] = [];
    const fxState = createSmokeFxState();
    let bubbleCounter = 0;
    let lastMouseClient: { x: number; y: number } | null = null;
    let stripBounds: GhostStripBounds | null =
      confinementRef.current === 'strip'
        ? measureStripBounds(anchorRef.current, initAnchor.x, initAnchor.y)
        : null;

    if (stripBounds) {
      state.anchorX = (stripBounds.left + stripBounds.right) / 2;
      state.anchorY = stripBounds.centerY;
      state.posX = state.anchorX;
      state.posY = state.anchorY;
    }

    const updateHomeAnchor = () => {
      if (typeof window === 'undefined') return;
      if (confinementRef.current === 'strip') {
        stripBounds = measureStripBounds(anchorRef.current, state.anchorX, state.anchorY);
        state.anchorX = (stripBounds.left + stripBounds.right) / 2;
        state.anchorY = stripBounds.centerY;
        return;
      }
      stripBounds = null;
      const next = measureHomeAnchor(anchorRef.current, window.innerWidth, window.innerHeight);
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
      if (!enableBubbleRef.current) return;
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
      const vw = typeof window !== 'undefined' ? window.innerWidth : 800;
      const tailSide = state.posX > vw * 0.56 ? 'right' : 'left';
      const nextMeta: RetroBubbleMeta = { id: bubbleCounter, text, variant, tailSide };
      activeBubbleMetaRef.current = nextMeta;
      setActiveBubble(nextMeta);
      state.bubbleTimer = variant === 'spoof' ? 1.85 : 3.0;
    };

    const activateDecoyPointer = (clientX: number, clientY: number, isTouch: boolean) => {
      state.pointerX = clientX;
      state.pointerY = clientY;
      state.pointerActive = true;
      state.pointerIsTouch = isTouch;
      state.returningBurstFired = false;
      state.lastPointerMoveTimeMs = performance.now();

      if (decoyEnabledRef.current && state.mode !== 'decoy-chase') {
        state.mode = 'decoy-chase';
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      if (!decoyEnabledRef.current || isOverlayDialogOpen()) return;
      if (isInteractiveGhostUiTarget(e.target)) return;
      if (!lastMouseClient) {
        lastMouseClient = { x: e.clientX, y: e.clientY };
        return;
      }
      if (!state.pointerActive && Math.hypot(e.clientX - lastMouseClient.x, e.clientY - lastMouseClient.y) <= 4) {
        return;
      }
      lastMouseClient = { x: e.clientX, y: e.clientY };
      activateDecoyPointer(e.clientX, e.clientY, false);
    };

    const handleTouchStart = (e: TouchEvent) => {
      soundEngine.unlock();
      if (!decoyEnabledRef.current || isOverlayDialogOpen()) return;
      if (isInteractiveGhostUiTarget(e.target)) return;

      const touch = e.touches[0];
      if (!touch) return;
      state.pointerTouchDown = true;
      state.rightBounceProgress = 0.0;
      soundEngine.playBounce(soundEnabledRef.current);
      spawnAnimeSmokeBurst(fxState, state.posX, state.posY + 12, 0, -1, 0.9, 'brake');
      activateDecoyPointer(touch.clientX, touch.clientY, true);
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!decoyEnabledRef.current || isOverlayDialogOpen()) return;
      if (isInteractiveGhostUiTarget(e.target)) return;

      const touch = e.touches[0];
      if (!touch) return;
      state.pointerTouchDown = true;
      activateDecoyPointer(touch.clientX, touch.clientY, true);
    };

    const handleTouchEnd = () => {
      state.pointerTouchDown = false;
      if (state.pointerActive) {
        state.lastPointerMoveTimeMs = performance.now();
      }
    };

    const handleMouseDown = (e: MouseEvent) => {
      soundEngine.unlock();
      if (isOverlayDialogOpen() || isInteractiveGhostUiTarget(e.target)) return;

      state.clickReactionCount += 1;
      const shouldSpoof =
        confinementRef.current !== 'strip' &&
        state.mode !== 'spoof-lunge' &&
        state.mode !== 'spoof-prep' &&
        (!decoyEnabledRef.current || state.clickReactionCount % 2 === 0);

      if (shouldSpoof) {
        state.pointerActive = false;
        triggerSpoofSequence(state, window.innerWidth, window.innerHeight, clearBubble);
        return;
      }

      state.rightBounceProgress = 0.0;
      soundEngine.playBounce(soundEnabledRef.current);
      spawnAnimeSmokeBurst(fxState, state.posX, state.posY + 12, 0, -1, 1.0, 'dash');
      if (state.bubbleTimer <= 0) {
        spawnBubble('idle');
      }
    };

    const handleResize = () => {
      resizeFxCanvas();
      updateHomeAnchor();
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (stripBounds) {
        state.posX = clamp(state.posX, stripBounds.left, stripBounds.right);
        state.posY = clamp(state.posY, stripBounds.minY, stripBounds.maxY);
      } else {
        state.posX = clamp(state.posX, 56, Math.max(56, vw - 56));
        state.posY = clamp(state.posY, 72, Math.max(72, vh - 96));
      }
    };

    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateHomeAnchor) : null;
    if (anchorRef.current) {
      resizeObserver?.observe(anchorRef.current);
    }

    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('touchstart', handleTouchStart, { passive: true });
    window.addEventListener('touchmove', handleTouchMove, { passive: true });
    window.addEventListener('touchend', handleTouchEnd, { passive: true });
    window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
    window.addEventListener('resize', handleResize);
    window.addEventListener('scroll', updateHomeAnchor, { passive: true });

    let rafId: number | null = null;
    let lastTime = performance.now();
    const startTime = lastTime;
    let smoothedVoice = 0;

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const elapsed = (now - startTime) / 1000;
      const vw = window.innerWidth;
      const vh = window.innerHeight;

      if (confinementRef.current === 'strip') {
        stripBounds = measureStripBounds(anchorRef.current, state.anchorX, state.anchorY);
        state.anchorX = (stripBounds.left + stripBounds.right) / 2;
        state.anchorY = stripBounds.centerY;
      } else {
        stripBounds = null;
      }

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
      smoothedVoice = lerp(smoothedVoice, targetVoice, Math.min(1, dt * 15));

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
      const floatBob =
        Math.sin(elapsed * (2.4 + smoothedVoice * 3.8)) * (3.2 + smoothedVoice * 1.8) +
        Math.abs(Math.sin(elapsed * 1.2)) * 1.4;

      renderGhostPixelFrame(ctx, imageData, {
        t: elapsed,
        bobOffset: floatBob + step.rightHopPx * 0.22,
        trailX: clamp(-state.smoothVelX * 0.018, -11.5, 11.5),
        flareVert: clamp(-state.smoothVelY * 0.008, -3.5, 4.0) + smoothedVoice * 2.2,
        gazeYaw: state.currentGazeYaw,
        gazePitch: state.currentGazePitch,
        blinkScaleY: step.blinkScaleY,
        eyeWideFactor: step.eyeWideFactor,
        voiceEnergy: smoothedVoice,
        palette,
      });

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
        activeBubbleMeta: activeBubbleMetaRef.current,
        elevatedOverlay: elevatedOverlayRef.current,
      });

      updateAndDrawAnimeSmoke(fxState, fxCtx, fxCanvas, dt);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      resizeObserver?.disconnect();
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('touchstart', handleTouchStart);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('touchend', handleTouchEnd);
      window.removeEventListener('touchcancel', handleTouchEnd);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('scroll', updateHomeAnchor);
      soundEngine.dispose();
      soundEngineRef.current = null;
    };
  }, [anchorRef]);

  return {
    wrapperRef,
    canvasRef,
    fxCanvasRef,
    trailWrapRefs,
    trailCanvasRefs,
    streakRef,
    bubbleWrapRef,
    activeBubble,
    handleBubbleOpen,
    handleTypeChar,
  };
}
