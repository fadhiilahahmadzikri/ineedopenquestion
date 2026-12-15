import type { MutableRefObject } from 'react';
import type { MascotStudioConfig } from '@/shared/config';
import { drawOrbitingBats } from './aura-bats-renderer';
import { DEFAULT_GHOST_SIZE, FX_PIXEL_RATIO, type RetroBubbleMeta, type RetroGhostSize } from './constants';
import { updateAndDrawEtherealMist, type EtherealFxState } from './ethereal-fx-renderer';
import type { GhostKinematicState, StepBehaviorResult } from './ghost-behavior-state';
import {
  renderEyeGlowOverlay,
  renderFrontBatsOverlay,
  type SmoothFaceSnapshot,
} from './ghost-eye-overlay-renderer';
import { renderGhostPixelFrame } from './ghost-sprite-renderer';
import { applyGhostDomTransforms, type GhostFrameSpace, type MotionBlurRingBuffer } from './motion-helpers';
import { buildRetroGhostPalette, clamp, hexToRgb, type RgbColor } from './palette';
import type { MouthVisemeKey } from './viseme';

export function renderGhostFramePipeline(params: {
  ctx: CanvasRenderingContext2D;
  imageData: ImageData;
  data: Uint8ClampedArray;
  fxCtx: CanvasRenderingContext2D | null;
  fxCanvas: HTMLCanvasElement | null;
  blurCtx: CanvasRenderingContext2D | null;
  blurCanvas: HTMLCanvasElement | null;
  eyeGlowCtx: CanvasRenderingContext2D | null;
  eyeGlowCanvas: HTMLCanvasElement | null;
  eyeGlowHadPixels: boolean;
  frontBatsCtx: CanvasRenderingContext2D | null;
  frontBatsCanvas: HTMLCanvasElement | null;
  frontBatsHadPixels: boolean;
  tintCanvas: HTMLCanvasElement | null;
  tintCtx: CanvasRenderingContext2D | null;
  blurRing: MotionBlurRingBuffer;
  fxState: EtherealFxState;
  wrapper: HTMLDivElement;
  canvas: HTMLCanvasElement;
  bubbleWrapEl: HTMLDivElement | null;
  tipOffsetRef: MutableRefObject<number | null>;
  activeBubbleMeta: RetroBubbleMeta | null;
  smoothFace: SmoothFaceSnapshot;
  state: GhostKinematicState;
  step: StepBehaviorResult;
  studio: MascotStudioConfig;
  currentRgb: RgbColor;
  fogRgb: RgbColor;
  size?: RetroGhostSize;
  elevatedOverlay: boolean;
  isContained: boolean;
  space: GhostFrameSpace;
  dt: number;
  elapsed: number;
  desiredVisemeKey: MouthVisemeKey;
}): { eyeGlowHadPixels: boolean; frontBatsHadPixels: boolean } {
  const {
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
    bubbleWrapEl,
    tipOffsetRef,
    activeBubbleMeta,
    smoothFace,
    state,
    step,
    studio,
    currentRgb,
    fogRgb,
    size,
    elevatedOverlay,
    isContained,
    space,
    dt,
    elapsed,
    desiredVisemeKey,
  } = params;

  const clampedZ = clamp(state.posZ, -0.95, 1.15);
  const depthScale = Math.pow(1.98, clampedZ) * clamp(studio.scale, 0.4, 1.8);
  const fogFactor = clampedZ < 0 ? clamp(-clampedZ * 0.42, 0, 0.42) : 0;
  const resolvedAuraHex =
    step.effectiveEmotion === 'angry' && studio.angryAuraColor !== 'auto'
      ? studio.angryAuraColor
      : studio.auraColor;
  const auraRgb = hexToRgb(resolvedAuraHex);

  const palette = buildRetroGhostPalette({
    baseRgb: currentRgb,
    fogFactor,
    angryBlend: step.angryBlend,
    darkBlend: step.darkBlend,
    auraRgb,
    angryBodyRgb: studio.angryBodyColor !== 'auto' ? hexToRgb(studio.angryBodyColor) : null,
    angryTintStrength: studio.angryTintStrength,
    darkVoidRgb: studio.darkVoidColor !== 'auto' ? hexToRgb(studio.darkVoidColor) : null,
    fogRgb,
  });

  const floatT = elapsed * studio.floatSpeed;
  const floatBob =
    (Math.sin(floatT * 2.6) * 3.1 + Math.abs(Math.sin(floatT * 1.3)) * 1.3) * studio.floatAmp -
    step.angryBlend * 5.2;

  renderGhostPixelFrame({
    ctx,
    imageData,
    data,
    t: elapsed,
    bobOffset: floatBob,
    spineBend: step.spineBend,
    clothMidX: step.clothMidX,
    clothTailX: step.clothTailX,
    clothTailY: step.clothTailY,
    clothPhase: step.clothPhase,
    clothFlutterPhase: step.clothFlutterPhase,
    clothEnergy: step.clothEnergy,
    clothWaveMult: studio.clothWave,
    armReachL: step.armReachL,
    armReachR: step.armReachR,
    armLiftL: step.armLiftL,
    armLiftR: step.armLiftR,
    armHipL: step.armHipL,
    armHipR: step.armHipR,
    vanishAmount: step.vanishAmount,
    vanishDirX: step.vanishDirX,
    vanishDirY: step.vanishDirY,
    gazeYaw: state.currentGazeYaw,
    gazePitch: state.currentGazePitch,
    blinkScaleY: step.blinkScaleY,
    emotion: step.effectiveEmotion,
    angryBlend: step.angryBlend,
    eyeGlowWhite: studio.eyeGlowWhite,
    mouthEnabled: studio.mouthEnabled,
    mouthKey: desiredVisemeKey,
    palette,
    onSmoothFaceUpdate: (snapshot) => Object.assign(smoothFace, snapshot),
  });

  const isWide = typeof window !== 'undefined' && window.innerWidth >= 640;
  const spritePx = isWide
    ? (size?.desktop ?? DEFAULT_GHOST_SIZE.desktop)
    : (size?.mobile ?? DEFAULT_GHOST_SIZE.mobile);

  const transformResult = applyGhostDomTransforms({
    state,
    step,
    elapsed,
    clampedZ,
    depthScale,
    vw: space.vw,
    vh: space.vh,
    wrapper,
    canvas,
    blurCanvas,
    blurCtx,
    blurRing,
    tintCanvas,
    tintCtx,
    fxState,
    bubbleWrapEl,
    tipOffsetRef,
    activeBubbleMeta,
    elevatedOverlay,
    spritePx,
    bobOffset: floatBob,
    tiltMult: studio.tilt,
    motionBlurMult: studio.motionBlur,
    auraHeat: studio.auraHeat,
    angryAuraRgb: auraRgb,
    isContained,
    bubbleWidth: bubbleWrapEl?.offsetWidth,
    bubbleHeight: bubbleWrapEl?.offsetHeight,
  });

  if (fxCtx && fxCanvas) {
    updateAndDrawEtherealMist({
      fxCtx,
      fxCanvas,
      fxState,
      dt,
      elapsed,
      ghostX: state.posX,
      ghostY: transformResult.renderY,
      depthScale,
      angryBlend: step.angryBlend,
      vanishAmount: step.vanishAmount,
      mistDensity: studio.mistDensity,
      auraHeat: studio.auraHeat,
      smokeColor: studio.smokeColor,
      bodyRgb: currentRgb,
      angryAuraRgb: auraRgb,
    });

    if (step.darkBlend > 0.015 && step.vanishAmount < 0.72) {
      fxState.fxHadPixels = true;
      drawOrbitingBats(fxCtx, {
        elapsed,
        ghostX: state.posX / FX_PIXEL_RATIO,
        ghostY: transformResult.renderY / FX_PIXEL_RATIO,
        depthScale: depthScale / FX_PIXEL_RATIO,
        darkBlend: step.darkBlend,
        vanishAmount: step.vanishAmount,
        batCount: studio.batCount,
        batSpeed: studio.batSpeed,
        layer: 'back',
      });
    }
  }

  const nextEyeGlowHadPixels =
    eyeGlowCtx && eyeGlowCanvas
      ? renderEyeGlowOverlay({
          eyeGlowCtx,
          eyeGlowCanvas,
          hadPixels: eyeGlowHadPixels,
          smoothFace,
          cfg: studio,
          vanishAmount: step.vanishAmount,
          elapsed,
          clothMidX: step.clothMidX,
        })
      : eyeGlowHadPixels;

  const nextFrontBatsHadPixels =
    frontBatsCtx && frontBatsCanvas
      ? renderFrontBatsOverlay({
          frontBatsCtx,
          frontBatsCanvas,
          hadPixels: frontBatsHadPixels,
          darkBlend: step.darkBlend,
          vanishAmount: step.vanishAmount,
          elapsed,
          posX: state.posX,
          posY: transformResult.renderY,
          depthScale,
          batCount: studio.batCount,
          batSpeed: studio.batSpeed,
        })
      : frontBatsHadPixels;

  return {
    eyeGlowHadPixels: nextEyeGlowHadPixels,
    frontBatsHadPixels: nextFrontBatsHadPixels,
  };
}
