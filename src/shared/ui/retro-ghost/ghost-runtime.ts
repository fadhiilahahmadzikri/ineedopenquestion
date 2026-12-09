import type { MutableRefObject, RefObject } from 'react';
import { FLUID_AMBIENT_LOBES, ambientAudioSource } from '@/shared/lib/voice';
import {
  DEFAULT_GHOST_SIZE,
  GRID_SIZE,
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
  BLUR_PIXEL_RATIO,
  applyGhostDomTransforms,
  createMotionBlurRingBuffer,
  isOverlayDialogOpen,
  measureHomeAnchor,
  measureStripBounds,
  resolveBubbleTailSide,
  resolveGhostFrameSpace,
  type GhostStripBounds,
} from './motion-helpers';
import { buildRetroGhostPalette, clamp, lerp, type RgbColor } from './palette';
import {
  FX_PIXEL_RATIO,
  createSmokeFxState,
  spawnAnimeSmokeBurst,
  updateAndDrawAnimeSmoke,
} from './smoke-fx';
import type { RetroSoundEngine } from './sound-engine';
import {
  VISEME_SHAPES,
  sampleExternalSubtitleViseme,
  stepMouthMorphState,
  type GhostEmotion,
  type GhostEmotionMode,
  type MutableMouthShape,
  type VisemeKey,
} from './viseme';

export interface GhostEngineLiveConfig {
  targetRgb: RgbColor;
  fogRgb: RgbColor;
  wanderEnabled: boolean;
  size?: RetroGhostSize;
  decoyIdleTimeoutMs: number;
  idleMessages: readonly string[];
  spoofMessages: readonly string[];
  voiceReactive: boolean;
  voiceLevel: number;
  positioning: RetroGhostPositioning;
  elevatedOverlay: boolean;
  externalBubble?: ExternalGhostBubble | null;
  emotion: GhostEmotionMode;
  waitingSleep: boolean;
  allowLegacyAndMouthlessVariations: boolean;
}

export interface GhostLipSyncBridge {
  typingViseme: VisemeKey;
  typingEnergy: number;
  isTyping: boolean;
}

function resolveSpriteSizePx(size?: RetroGhostSize): number {
  const mediaVw = typeof window !== 'undefined' ? window.innerWidth : 900;
  return mediaVw >= 640
    ? (size?.desktop ?? DEFAULT_GHOST_SIZE.desktop)
    : (size?.mobile ?? DEFAULT_GHOST_SIZE.mobile);
}

/**
 * Starts the imperatively animated 128x128 pixel sprite loop, observers,
 * window listeners, blur ring buffer, and viewport pause controller.
 */
export function mountGhostCanvasRuntime(params: {
  canvas: HTMLCanvasElement;
  wrapper: HTMLDivElement;
  fxCanvas: HTMLCanvasElement | null;
  blurCanvas: HTMLCanvasElement | null;
  bubbleWrapRef: RefObject<HTMLDivElement | null>;
  tipOffsetRef: MutableRefObject<number | null>;
  anchorRef: RefObject<HTMLElement | null>;
  containerRef?: RefObject<HTMLElement | null>;
  cfgRef: RefObject<GhostEngineLiveConfig>;
  decoyEnabledRef: RefObject<boolean>;
  soundEnabledRef: RefObject<boolean>;
  enableBubbleRef: RefObject<boolean>;
  confinementRef: RefObject<RetroGhostConfinement>;
  lipSyncRef: RefObject<GhostLipSyncBridge>;
  soundEngine: RetroSoundEngine;
  activeBubbleMetaRef: MutableRefObject<RetroBubbleMeta | null>;
  activeEmotionRef: MutableRefObject<GhostEmotion>;
  onBubbleChange: (next: RetroBubbleMeta | null) => void;
  onEmotionChange: (next: GhostEmotion) => void;
}): () => void {
  const {
    canvas,
    wrapper,
    fxCanvas,
    blurCanvas,
    bubbleWrapRef,
    tipOffsetRef,
    anchorRef,
    containerRef,
    cfgRef,
    decoyEnabledRef,
    soundEnabledRef,
    enableBubbleRef,
    confinementRef,
    lipSyncRef,
    soundEngine,
    activeBubbleMetaRef,
    activeEmotionRef,
    onBubbleChange,
    onEmotionChange,
  } = params;

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return () => {};

  const fxCtx = fxCanvas ? fxCanvas.getContext('2d', { alpha: true }) : null;
  const blurCtx = blurCanvas ? blurCanvas.getContext('2d', { alpha: true }) : null;
  const blurRing = createMotionBlurRingBuffer();

  let cachedSpace = resolveGhostFrameSpace(
    cfgRef.current.positioning === 'container' ? (containerRef?.current ?? null) : null,
  );
  const refreshCachedSpace = () => {
    cachedSpace = resolveGhostFrameSpace(
      cfgRef.current.positioning === 'container' ? (containerRef?.current ?? null) : null,
    );
    return cachedSpace;
  };

  const resizeFxCanvas = () => {
    if (typeof window === 'undefined') return;
    const space = refreshCachedSpace();
    if (fxCanvas) {
      fxCanvas.width = Math.max(1, Math.ceil(space.vw / FX_PIXEL_RATIO));
      fxCanvas.height = Math.max(1, Math.ceil(space.vh / FX_PIXEL_RATIO));
    }
    if (blurCanvas) {
      blurCanvas.width = Math.max(1, Math.ceil(space.vw / BLUR_PIXEL_RATIO));
      blurCanvas.height = Math.max(1, Math.ceil(space.vh / BLUR_PIXEL_RATIO));
    }
  };
  resizeFxCanvas();

  const imageData = ctx.createImageData(GRID_SIZE, GRID_SIZE);
  const currentRgb: [number, number, number] = [...cfgRef.current.targetRgb];
  const mouthState: MutableMouthShape = { ...VISEME_SHAPES.SMILE };

  const initSpace = refreshCachedSpace();
  const initAnchor = measureHomeAnchor(
    anchorRef.current,
    initSpace.vw,
    initSpace.vh,
    initSpace.originX,
    initSpace.originY,
  );
  const state = createInitialGhostState(initAnchor.x, initAnchor.y);

  const fxState = createSmokeFxState();
  let bubbleCounter = 0;
  let stripBounds: GhostStripBounds | null =
    confinementRef.current === 'strip'
      ? measureStripBounds(
          anchorRef.current,
          initAnchor.x,
          initAnchor.y,
          resolveSpriteSizePx(cfgRef.current.size) / 2,
          initSpace.originX,
          initSpace.originY,
        )
      : null;

  if (stripBounds) {
    state.anchorX = (stripBounds.left + stripBounds.right) / 2;
    state.anchorY = stripBounds.centerY;
    state.posX = state.anchorX;
    state.posY = state.anchorY;
    state.goalX = state.anchorX;
    state.goalY = state.anchorY;
    state.dynX.reset(state.anchorX);
    state.dynY.reset(state.anchorY);
  }

  const updateHomeAnchor = () => {
    if (typeof window === 'undefined') return;
    const space = refreshCachedSpace();
    if (confinementRef.current === 'strip') {
      stripBounds = measureStripBounds(
        anchorRef.current,
        state.anchorX,
        state.anchorY,
        resolveSpriteSizePx(cfgRef.current.size) / 2,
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
      onBubbleChange(null);
    }
    state.bubbleTimer = 0;
  };

  const spawnBubble = (variant: BubbleVariant = 'idle') => {
    if (!enableBubbleRef.current || cfgRef.current.externalBubble !== undefined) return;
    const list =
      variant === 'spoof' ? cfgRef.current.spoofMessages : cfgRef.current.idleMessages;
    if (!list || list.length === 0) return;

    let idx = Math.floor(Math.random() * list.length);
    if (list.length > 1 && idx === state.lastMsgIdx) {
      idx = (idx + 1) % list.length;
    }
    state.lastMsgIdx = idx;

    const text = list[idx];
    if (!text) return;

    bubbleCounter += 1;
    const tailSide = resolveBubbleTailSide(state.posX, cachedSpace.vw);
    const nextMeta: RetroBubbleMeta = { id: bubbleCounter, text, variant, tailSide };
    activeBubbleMetaRef.current = nextMeta;
    onBubbleChange(nextMeta);
    const readTime = clamp(1.9 + text.length * 0.065, 2.4, 5.2);
    state.bubbleTimer = variant === 'spoof' ? 1.85 : readTime;
  };

  const resizeObserver =
    typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateHomeAnchor) : null;
  if (anchorRef.current) resizeObserver?.observe(anchorRef.current);
  if (containerRef?.current) resizeObserver?.observe(containerRef.current);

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
    const dt = Math.min(0.045, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    elapsed += dt;
    const cfg = cfgRef.current;
    const space = cachedSpace;
    const vw = space.vw;
    const vh = space.vh;

    const colorLerp = Math.min(1, dt * 8);
    currentRgb[0] = lerp(currentRgb[0], cfg.targetRgb[0], colorLerp);
    currentRgb[1] = lerp(currentRgb[1], cfg.targetRgb[1], colorLerp);
    currentRgb[2] = lerp(currentRgb[2], cfg.targetRgb[2], colorLerp);

    if (state.bubbleTimer > 0) {
      state.bubbleTimer -= dt;
      if (state.bubbleTimer <= 0) clearBubble();
    }

    const ambientEnergy =
      cfg.voiceReactive && ambientAudioSource.isActive()
        ? ambientAudioSource.sample(FLUID_AMBIENT_LOBES, elapsed).rawEnergy
        : 0;
    const audioFormant = cfg.voiceReactive ? ambientAudioSource.sampleVocalFormants() : null;
    const extBubble = cfg.externalBubble;
    const subtitleFormant = extBubble ? sampleExternalSubtitleViseme(extBubble) : null;
    const targetVoice = clamp(
      Math.max(cfg.voiceLevel, ambientEnergy, subtitleFormant?.energy ?? 0),
      0,
      1,
    );
    smoothedVoice = lerp(
      smoothedVoice,
      targetVoice,
      Math.min(1, dt * (targetVoice > smoothedVoice ? 6.5 : 3.2)),
    );

    const isSpeakingAudio =
      (audioFormant !== null && audioFormant.energy > 0.05) ||
      (subtitleFormant !== null && subtitleFormant.energy > 0.05) ||
      cfg.voiceLevel > 0.08;
    const isTalkingOrTyping = isSpeakingAudio || lipSyncRef.current.isTyping;
    const lockAnchor = extBubble !== undefined && extBubble !== null;

    const step = stepGhostBehavior({
      state,
      nowMs: now,
      dt,
      elapsed,
      vw,
      vh,
      decoyEnabled: decoyEnabledRef.current,
      wanderEnabled: cfg.wanderEnabled,
      idleTimeoutMs: cfg.decoyIdleTimeoutMs,
      overlayOpen: isOverlayDialogOpen() && !cfg.elevatedOverlay,
      stripBounds,
      voiceEnergy: smoothedVoice,
      emotionMode: cfg.emotion,
      waitingSleep: cfg.waitingSleep,
      isTalkingOrTyping,
      allowLegacyAndMouthlessVariations: cfg.allowLegacyAndMouthlessVariations,
      lockAnchor,
      effects: {
        onSpawnBubble: spawnBubble,
        onClearBubble: clearBubble,
        onPlayZip: () => soundEngine.playZip(soundEnabledRef.current),
        onPlayBounce: (intensity) => soundEngine.playBounce(soundEnabledRef.current, intensity),
        onPlaySpoofLunge: () => soundEngine.playSpoofLunge(soundEnabledRef.current),
        onSpawnSmoke: (ox, oy, dx, dy, depth, mode) =>
          spawnAnimeSmokeBurst(fxState, ox, oy, dx, dy, depth, mode),
      },
    });

    if (step.effectiveEmotion !== activeEmotionRef.current) {
      activeEmotionRef.current = step.effectiveEmotion;
      onEmotionChange(step.effectiveEmotion);
    }

    stepMouthMorphState(mouthState, {
      dt,
      elapsed,
      emotion: step.effectiveEmotion,
      audioFormant,
      subtitleFormant,
      voiceLevel: cfg.voiceLevel,
      typingViseme: lipSyncRef.current.typingViseme,
      typingEnergy: lipSyncRef.current.typingEnergy,
      isTyping: lipSyncRef.current.isTyping,
      isSpeakingAudio,
    });

    const clampedZ = clamp(state.posZ, -0.95, 1.15);
    const depthScale = Math.pow(1.98, clampedZ);
    const fogFactor = clampedZ < 0 ? clamp(-clampedZ * 0.42, 0, 0.42) : 0;

    const palette = buildRetroGhostPalette(currentRgb, cfg.fogRgb, fogFactor);
    const spritePx = resolveSpriteSizePx(cfg.size);
    const floatBob =
      Math.sin(elapsed * 2.4) * (2.6 + smoothedVoice * 0.55) +
      Math.abs(Math.sin(elapsed * 1.2)) * 1.1;
    const bobOffset = floatBob + step.rightHopPx * 0.18;

    renderGhostPixelFrame(ctx, imageData, {
      t: elapsed,
      bobOffset,
      spineBend: step.spineBend,
      clothMidX: step.clothMidX,
      clothTailX: step.clothTailX,
      clothTailY: step.clothTailY,
      clothPhase: step.clothPhase,
      clothFlutterPhase: step.clothFlutterPhase,
      clothEnergy: step.clothEnergy,
      gazeYaw: state.currentGazeYaw,
      gazePitch: state.currentGazePitch,
      blinkScaleY: step.blinkScaleY,
      eyeWideFactor: step.eyeWideFactor,
      emotion: step.effectiveEmotion,
      eyeStyle: step.eyeStyle,
      showMouth: step.showRestMouth,
      mouth: mouthState,
      voiceEnergy: smoothedVoice,
      palette,
    });

    const renderBubbleMeta: RetroBubbleMeta | null =
      extBubble !== undefined
        ? extBubble
          ? {
              id: extBubble.id,
              text: extBubble.text,
              variant: 'subtitle',
              tailSide: 'center',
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
      blurCanvas,
      blurCtx,
      blurRing,
      bubbleWrapEl: bubbleWrapRef.current,
      tipOffsetRef,
      activeBubbleMeta: renderBubbleMeta,
      elevatedOverlay: cfg.elevatedOverlay,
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
    cfgRef.current.positioning === 'container' &&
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
  if (visibilityTarget) intersectionObserver?.observe(visibilityTarget);

  const handleVisibilityChange = () => {
    isPageVisible = !document.hidden;
    if (isInViewport && isPageVisible) startRaf();
    else stopRaf();
  };
  document.addEventListener('visibilitychange', handleVisibilityChange);

  startRaf();

  return () => {
    stopRaf();
    intersectionObserver?.disconnect();
    document.removeEventListener('visibilitychange', handleVisibilityChange);
    resizeObserver?.disconnect();
    detachWindowListeners();
  };
}
