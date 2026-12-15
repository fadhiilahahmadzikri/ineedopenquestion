import type { MutableRefObject, RefObject } from 'react';
import type { MascotStudioConfig, MascotVowel } from '@/shared/config';
import {
  GRID_SIZE,
  type BubbleVariant,
  type ExternalGhostBubble,
  type RetroBubbleMeta,
  type RetroGhostCommand,
  type RetroGhostConfinement,
  type RetroGhostPositioning,
  type RetroGhostSize,
} from './constants';
import { createEtherealFxState } from './ethereal-fx-renderer';
import { createInitialGhostState, stepGhostBehavior } from './ghost-behavior-stepper';
import { renderGhostFramePipeline } from './ghost-frame-pipeline';
import { attachGhostWindowListeners } from './ghost-interaction-handlers';
import {
  buildRuntimeBubbleMeta,
  createDefaultSmoothFaceSnapshot,
  createGhostCommandHandler,
  createGhostRuntimeEffects,
  pickNextBubbleMessage,
  resizeGhostOverlayCanvases,
  stepRuntimeVoiceInput,
} from './ghost-runtime-helpers';
import { attachGhostVisibilityObservers } from './ghost-runtime-observers';
import {
  createMotionBlurRingBuffer,
  createOffscreenCanvasPair,
  isOverlayDialogOpen,
  measureHomeAnchor,
  measureStripBounds,
  resolveGhostFrameSpace,
} from './motion-helpers';
import { lerp } from './palette';
import type { RetroSoundEngine } from './sound-engine';
import {
  resolveGhostMouthViseme,
  type GhostEmotion,
  type MouthVisemeKey,
} from './viseme';

export interface GhostEngineLiveConfig {
  studioConfig: MascotStudioConfig;
  targetRgb: readonly [number, number, number];
  fogRgb: readonly [number, number, number];
  size?: RetroGhostSize;
  decoyIdleTimeoutMs: number;
  wanderEnabled: boolean;
  idleMessages: readonly string[];
  voiceReactive: boolean;
  voiceLevel: number;
  positioning: RetroGhostPositioning;
  elevatedOverlay: boolean;
  externalBubble?: ExternalGhostBubble | null;
  waitingSleep: boolean;
  manualVowel?: MascotVowel | null;
}

export interface GhostLipSyncBridge {
  typingViseme: MouthVisemeKey;
  typingEnergy: number;
  isTyping: boolean;
  lastTypedChar: string;
  lastTypedTimeMs: number;
}

export function mountGhostCanvasRuntime(params: {
  canvas: HTMLCanvasElement;
  wrapper: HTMLDivElement;
  fxCanvas: HTMLCanvasElement | null;
  blurCanvas: HTMLCanvasElement | null;
  eyeGlowCanvas: HTMLCanvasElement | null;
  frontBatsCanvas?: HTMLCanvasElement | null;
  bubbleWrapRef: RefObject<HTMLDivElement | null>;
  tipOffsetRef: MutableRefObject<number | null>;
  anchorRef: RefObject<HTMLElement | null>;
  containerRef?: RefObject<HTMLElement | null>;
  cfgRef: RefObject<GhostEngineLiveConfig>;
  decoyEnabledRef: RefObject<boolean>;
  soundEnabledRef: RefObject<boolean>;
  enableBubbleRef: RefObject<boolean>;
  mistDensityRef: RefObject<number>;
  confinementRef: RefObject<RetroGhostConfinement>;
  lipSyncRef: RefObject<GhostLipSyncBridge>;
  audioAnalyserRef?: RefObject<AnalyserNode | null>;
  externalCommandRef?: MutableRefObject<((cmd: RetroGhostCommand) => void) | null>;
  soundEngine: RetroSoundEngine;
  activeBubbleMetaRef: MutableRefObject<RetroBubbleMeta | null>;
  displayedBubbleRef: RefObject<RetroBubbleMeta | null>;
  activeEmotionRef: MutableRefObject<GhostEmotion>;
  onBubbleChange: (next: RetroBubbleMeta | null) => void;
  onEmotionChange: (next: GhostEmotion) => void;
  onLiveViseme?: (viseme: MouthVisemeKey) => void;
  onConfigPatch?: (patch: Partial<MascotStudioConfig>) => void;
}): () => void {
  const {
    canvas,
    wrapper,
    fxCanvas,
    blurCanvas,
    eyeGlowCanvas,
    frontBatsCanvas = null,
    bubbleWrapRef,
    tipOffsetRef,
    anchorRef,
    containerRef,
    cfgRef,
    decoyEnabledRef,
    soundEnabledRef,
    enableBubbleRef,
    mistDensityRef,
    confinementRef,
    lipSyncRef,
    audioAnalyserRef,
    externalCommandRef,
    soundEngine,
    activeBubbleMetaRef,
    displayedBubbleRef,
    activeEmotionRef,
    onBubbleChange,
    onEmotionChange,
    onLiveViseme,
    onConfigPatch,
  } = params;

  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) return () => {};

  const fxCtx = fxCanvas ? fxCanvas.getContext('2d', { alpha: true }) : null;
  const blurCtx = blurCanvas ? blurCanvas.getContext('2d', { alpha: true }) : null;
  const eyeGlowCtx = eyeGlowCanvas ? eyeGlowCanvas.getContext('2d', { alpha: true }) : null;
  const frontBatsCtx = frontBatsCanvas ? frontBatsCanvas.getContext('2d', { alpha: true }) : null;
  const { canvas: tintCanvas, ctx: tintCtx } = createOffscreenCanvasPair();
  const blurRing = createMotionBlurRingBuffer();
  const fxState = createEtherealFxState();

  const isCoarsePointer =
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const minFrameIntervalMs = isCoarsePointer ? 33 : 22;

  let cachedSpace = resolveGhostFrameSpace(
    cfgRef.current.positioning === 'container' ? (containerRef?.current ?? null) : null,
  );
  const refreshCachedSpace = () => {
    cachedSpace = resolveGhostFrameSpace(
      cfgRef.current.positioning === 'container' ? (containerRef?.current ?? null) : null,
    );
    return cachedSpace;
  };

  let lastOverlayVw = 0;
  let lastOverlayVh = 0;
  let metricsDirty = true;
  const resizeOverlayCanvases = () => {
    metricsDirty = true;
    const space = refreshCachedSpace();
    lastOverlayVw = space.vw;
    lastOverlayVh = space.vh;
    resizeGhostOverlayCanvases({
      space,
      fxCanvas,
      blurCanvas,
      eyeGlowCanvas,
      frontBatsCanvas,
      frontBatsCtx,
    });
  };
  resizeOverlayCanvases();

  const initialAnchor = measureHomeAnchor(anchorRef.current, cachedSpace.vw, cachedSpace.vh, cachedSpace.originX, cachedSpace.originY);
  const state = createInitialGhostState(initialAnchor.x, initialAnchor.y);
  const imageData = ctx.createImageData(GRID_SIZE, GRID_SIZE);
  const data = imageData.data;

  const currentRgb: [number, number, number] = [...cfgRef.current.targetRgb];
  const smoothFace = createDefaultSmoothFaceSnapshot();

  let bubbleCounter = 0;
  let eyeGlowHadPixels = false;
  let frontBatsHadPixels = false;
  let smoothedVoice = 0;
  let lastReportedViseme: MouthVisemeKey = 'CLOSED';
  let analyserBins: Uint8Array | null = null;
  let cachedStripBounds =
    confinementRef.current === 'strip'
      ? measureStripBounds(anchorRef.current, state.anchorX, state.anchorY, 44, cachedSpace.originX, cachedSpace.originY)
      : null;
  let lastBoundsSyncMs = 0;
  let cachedOverlayOpen = isOverlayDialogOpen();
  let lastOverlayCheckMs = 0;

  const getStripBounds = () =>
    confinementRef.current === 'strip'
      ? measureStripBounds(anchorRef.current, state.anchorX, state.anchorY, 44, cachedSpace.originX, cachedSpace.originY)
      : null;

  const updateHomeAnchor = () => {
    metricsDirty = true;
    const space = refreshCachedSpace();
    const pt = measureHomeAnchor(anchorRef.current, space.vw, space.vh, space.originX, space.originY);
    state.anchorX = pt.x;
    state.anchorY = pt.y;
    if (state.mode === 'home-idle') {
      state.goalX = pt.x;
      state.goalY = pt.y;
    }
  };

  const spawnBubble = (variant: BubbleVariant = 'idle', explicitText?: string) => {
    if (!enableBubbleRef.current && variant !== 'custom') return;
    if (cfgRef.current.externalBubble) return;

    const pool = cfgRef.current.idleMessages;
    const text = explicitText?.trim() || pickNextBubbleMessage(pool, state) || '';
    if (!text) return;

    bubbleCounter += 1;
    const nextMeta = buildRuntimeBubbleMeta({
      id: bubbleCounter,
      text,
      variant,
      emotion: activeEmotionRef.current,
      studioConfig: cfgRef.current.studioConfig,
      posX: state.posX,
      vw: cachedSpace.vw,
    });
    activeBubbleMetaRef.current = nextMeta;
    onBubbleChange(nextMeta);
    state.bubbleTimer = Math.max(3.2, Math.min(6.4, text.length * 0.085 + 1.8));
  };

  const clearBubble = () => {
    if (activeBubbleMetaRef.current) {
      activeBubbleMetaRef.current = null;
      onBubbleChange(null);
    }
    state.bubbleTimer = 0;
  };

  const effects = createGhostRuntimeEffects({
    soundEngine,
    fxState,
    getSoundEnabled: () => soundEnabledRef.current,
    getMistDensity: () => mistDensityRef.current,
    onSpawnBubble: spawnBubble,
    onClearBubble: clearBubble,
  });

  if (externalCommandRef) {
    externalCommandRef.current = createGhostCommandHandler({
      state,
      soundEngine,
      effects,
      getSoundEnabled: () => soundEnabledRef.current,
      getPose: () => cfgRef.current.studioConfig.pose,
      getSpaceSize: () => ({ vw: cachedSpace.vw, vh: cachedSpace.vh }),
      getStripBounds,
      spawnBubble,
      onConfigPatch,
    });
  }

  let rafId = 0;
  let disposed = false;
  let isVisibleForRaf = true;
  let lastTime = performance.now() - minFrameIntervalMs;
  const startTime = performance.now();

  const stopRaf = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const scheduleNextFrame = () => {
    if (!disposed && isVisibleForRaf && !rafId) {
      rafId = requestAnimationFrame(animate);
    }
  };

  const animate = (now: number) => {
    rafId = 0;
    if (disposed || !isVisibleForRaf) return;
    if (now - lastTime < minFrameIntervalMs) {
      scheduleNextFrame();
      return;
    }
    const ctxLost = (ctx as CanvasRenderingContext2D & { isContextLost?: () => boolean }).isContextLost?.();
    if (ctxLost) {
      scheduleNextFrame();
      return;
    }
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
    lastTime = now;
    const elapsed = (now - startTime) / 1000;
    const cfg = cfgRef.current;
    const studio = cfg.studioConfig;
    const viewportChanged =
      cfg.positioning === 'viewport' &&
      typeof window !== 'undefined' &&
      (Math.round(window.innerWidth) !== Math.round(lastOverlayVw) ||
        Math.round(window.innerHeight) !== Math.round(lastOverlayVh));
    if (viewportChanged) {
      resizeOverlayCanvases();
      updateHomeAnchor();
    }
    if (metricsDirty || now - lastBoundsSyncMs >= 500) {
      refreshCachedSpace();
      cachedStripBounds = getStripBounds();
      metricsDirty = false;
      lastBoundsSyncMs = now;
    }
    if (now - lastOverlayCheckMs >= 150) {
      cachedOverlayOpen = isOverlayDialogOpen();
      lastOverlayCheckMs = now;
    }
    const space = cachedSpace;
    const stripBounds = cachedStripBounds;

    const colorLerp = Math.min(1, dt * 8);
    currentRgb[0] = lerp(currentRgb[0], cfg.targetRgb[0], colorLerp);
    currentRgb[1] = lerp(currentRgb[1], cfg.targetRgb[1], colorLerp);
    currentRgb[2] = lerp(currentRgb[2], cfg.targetRgb[2], colorLerp);

    if (state.bubbleTimer > 0) {
      state.bubbleTimer -= dt;
      if (state.bubbleTimer <= 0) clearBubble();
    }

    const voiceStep = stepRuntimeVoiceInput({
      voiceReactive: cfg.voiceReactive,
      voiceLevel: cfg.voiceLevel,
      smoothedVoice,
      isTyping: lipSyncRef.current.isTyping,
      dt,
      elapsed,
      externalBubble: cfg.externalBubble,
      customAnalyser: audioAnalyserRef?.current,
      analyserBins,
    });
    analyserBins = voiceStep.analyserBins;
    smoothedVoice = voiceStep.smoothedVoice;
    const isTalkingOrTyping = voiceStep.isTalkingOrTyping;
    const lockAnchor = cfg.externalBubble !== undefined && cfg.externalBubble !== null;

    const step = stepGhostBehavior({
      state,
      nowMs: now,
      dt,
      elapsed,
      vw: space.vw,
      vh: space.vh,
      decoyEnabled: decoyEnabledRef.current,
      wanderEnabled: cfg.wanderEnabled && studio.autoRoam,
      idleTimeoutMs: cfg.decoyIdleTimeoutMs,
      overlayOpen: cachedOverlayOpen,
      stripBounds,
      voiceEnergy: smoothedVoice,
      studioConfig: studio,
      waitingSleep: cfg.waitingSleep,
      isTalkingOrTyping,
      lockAnchor,
      effects,
    });

    if (step.effectiveEmotion !== activeEmotionRef.current) {
      activeEmotionRef.current = step.effectiveEmotion;
      onEmotionChange(step.effectiveEmotion);
    }

    const typingAgeSec = (now - lipSyncRef.current.lastTypedTimeMs) / 1000;
    const { viseme: desiredVisemeKey } = resolveGhostMouthViseme({
      emotion: step.effectiveEmotion,
      manualVowel: cfg.manualVowel,
      liveSpeechViseme: voiceStep.formantViseme,
      timedSample: voiceStep.subtitleSample,
      typingAgeSec,
      lastTypedChar: lipSyncRef.current.lastTypedChar,
      voiceLevel: smoothedVoice,
      talkEnergy: smoothedVoice,
      elapsed,
    });

    if (onLiveViseme && desiredVisemeKey !== lastReportedViseme) {
      lastReportedViseme = desiredVisemeKey;
      onLiveViseme(desiredVisemeKey);
    }

    const effectiveBubbleMeta =
      cfg.externalBubble !== undefined ? displayedBubbleRef.current : activeBubbleMetaRef.current;

    const overlayResult = renderGhostFramePipeline({
      ctx,
      imageData,
      data,
      fxCtx,
      fxCanvas,
      blurCtx,
      blurCanvas,
      eyeGlowCtx,
      eyeGlowCanvas,
      eyeGlowHadPixels,
      frontBatsCtx,
      frontBatsCanvas,
      frontBatsHadPixels,
      tintCanvas,
      tintCtx,
      blurRing,
      fxState,
      wrapper,
      canvas,
      bubbleWrapEl: bubbleWrapRef.current,
      tipOffsetRef,
      activeBubbleMeta: effectiveBubbleMeta,
      smoothFace,
      state,
      step,
      studio,
      currentRgb,
      fogRgb: cfg.fogRgb,
      size: cfg.size,
      elevatedOverlay: cfg.elevatedOverlay,
      isContained: cfg.positioning === 'container' || Boolean(stripBounds),
      space,
      dt,
      elapsed,
      desiredVisemeKey,
    });
    eyeGlowHadPixels = overlayResult.eyeGlowHadPixels;
    frontBatsHadPixels = overlayResult.frontBatsHadPixels;

    scheduleNextFrame();
  };

  scheduleNextFrame();

  const stopVisibility = attachGhostVisibilityObservers({
    positioning: cfgRef.current.positioning,
    containerEl: containerRef?.current ?? null,
    anchorEl: anchorRef.current ?? null,
    onVisibilityChange: (visible) => {
      isVisibleForRaf = visible;
      if (visible) {
        lastTime = performance.now() - minFrameIntervalMs;
        scheduleNextFrame();
      } else {
        stopRaf();
      }
    },
    onContainerResize: () => {
      resizeOverlayCanvases();
      updateHomeAnchor();
    },
  });

  const stopListeners = attachGhostWindowListeners({
    state,
    fxState,
    soundEngine,
    decoyEnabledRef,
    soundEnabledRef,
    mistDensityRef,
    confinementRef,
    getStripBounds,
    updateHomeAnchor,
    resizeFxCanvas: resizeOverlayCanvases,
    effects,
    spawnBubble,
  });

  return () => {
    disposed = true;
    stopRaf();
    stopVisibility();
    stopListeners();
    if (externalCommandRef) externalCommandRef.current = null;
  };
}
