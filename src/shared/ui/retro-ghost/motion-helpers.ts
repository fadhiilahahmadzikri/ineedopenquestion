import type { MutableRefObject } from 'react';
import {
  BUBBLE_DIMENSIONS,
  GHOST_HEAD_CENTER_Y,
  GHOST_HEAD_R,
  GRID_SIZE,
  HISTORY_FRAMES,
  type BubbleTailSide,
  type RetroBubbleMeta,
} from './constants';
import {
  renderMotionAndHeatBlur,
  type HistorySlot,
} from './aura-bats-renderer';
import type { EtherealFxState } from './ethereal-fx-renderer';
import type { GhostKinematicState, StepBehaviorResult, StripBoundsBox } from './ghost-behavior-state';
import { clamp, lerp, smoothstep, type RgbColor } from './palette';

export interface RoamTarget {
  x: number;
  y: number;
  z: number;
}

export type GhostStripBounds = StripBoundsBox;

export interface BlurHistorySlot {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
  speed: number;
  valid: boolean;
}

export interface MotionBlurRingBuffer {
  slots: BlurHistorySlot[];
  head: number;
  hadPixels: boolean;
}

export const BLUR_PIXEL_RATIO = 2;

export function createOffscreenCanvasPair(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D | null;
} {
  const canCreateCanvas = typeof document !== 'undefined';
  const canvas = canCreateCanvas ? document.createElement('canvas') : ({} as HTMLCanvasElement);
  if (canCreateCanvas) {
    canvas.width = GRID_SIZE;
    canvas.height = GRID_SIZE;
  }
  let ctx: CanvasRenderingContext2D | null = null;
  if (canCreateCanvas && typeof canvas.getContext === 'function') {
    try {
      ctx = canvas.getContext('2d', { alpha: true });
    } catch {
      ctx = null;
    }
  }
  return { canvas, ctx };
}

export function createMotionBlurRingBuffer(): MotionBlurRingBuffer {
  const slots: HistorySlot[] = Array.from({ length: HISTORY_FRAMES }, () => {
    const { canvas, ctx } = createOffscreenCanvasPair();
    return {
      canvas,
      ctx,
      x: 0,
      y: 0,
      rot: 0,
      sx: 1,
      sy: 1,
      speed: 0,
      valid: false,
    };
  });

  return { slots, head: 0, hadPixels: false };
}

const INTERACTIVE_SELECTOR =
  'button, a, input, textarea, select, label, [role="button"], [role="dialog"], [data-slot="drawer-content"], [data-ghost-ui="true"]';

const MODAL_OVERLAY_SELECTOR = '[role="dialog"], [data-slot="drawer-content"]';

export function isInteractiveGhostUiTarget(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false;
  return target.closest(INTERACTIVE_SELECTOR) !== null;
}

export function isOverlayDialogOpen(): boolean {
  if (typeof document === 'undefined') return false;
  return document.querySelector(MODAL_OVERLAY_SELECTOR) !== null;
}

export interface GhostFrameSpace {
  vw: number;
  vh: number;
  originX: number;
  originY: number;
  isContained: boolean;
}

export function resolveGhostFrameSpace(containerEl: HTMLElement | null): GhostFrameSpace {
  if (containerEl) {
    const rect = containerEl.getBoundingClientRect();
    const vw = containerEl.clientWidth || rect.width || 360;
    const vh = containerEl.clientHeight || rect.height || 260;
    return { vw, vh, originX: rect.left, originY: rect.top, isContained: true };
  }
  const vw = typeof window !== 'undefined' ? window.innerWidth : 900;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 640;
  return { vw, vh, originX: 0, originY: 0, isContained: false };
}

export function measureHomeAnchor(
  anchorEl: HTMLElement | null,
  vw: number,
  vh: number,
  originX = 0,
  originY = 0,
): { x: number; y: number } {
  if (anchorEl) {
    const rect = anchorEl.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      const localX = rect.left - originX + rect.width / 2;
      const localY = rect.top - originY + rect.height / 2;
      return {
        x: clamp(localX, 40, Math.max(40, vw - 40)),
        y: clamp(localY, 48, Math.max(48, vh - 40)),
      };
    }
  }
  return { x: vw * 0.5, y: vh * 0.44 };
}

export function measureStripBounds(
  anchorEl: HTMLElement | null,
  anchorX: number,
  anchorY: number,
  halfSpritePx = 44,
  originX = 0,
  originY = 0,
): GhostStripBounds {
  if (anchorEl) {
    const rect = anchorEl.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      const padX = Math.min(rect.width * 0.28, Math.max(24, halfSpritePx));
      const left = rect.left - originX + padX;
      const right = Math.max(left, rect.right - originX - padX);
      const centerY = rect.top - originY + rect.height / 2;
      return {
        left,
        right,
        centerX: (left + right) * 0.5,
        centerY,
        minY: centerY - 6,
        maxY: centerY + 6,
      };
    }
  }
  const fallbackSpan = 120;
  return {
    left: Math.max(36, anchorX - fallbackSpan),
    right: anchorX + fallbackSpan,
    centerX: anchorX,
    centerY: anchorY,
    minY: anchorY - 6,
    maxY: anchorY + 6,
  };
}

export function pickWanderTarget(
  vw: number,
  vh: number,
  stripBounds?: GhostStripBounds | null,
): RoamTarget {
  if (stripBounds) {
    return {
      x: lerp(stripBounds.left, stripBounds.right, Math.random()),
      y: stripBounds.centerY + lerp(-3, 3, Math.random()),
      z: lerp(-0.14, 0.14, Math.random()),
    };
  }

  const marginX = clamp(vw * 0.14, 78, 130);
  const marginTop = clamp(vh * 0.14, 78, 130);
  const marginBottom = clamp(vh * 0.22, 110, 180);

  return {
    x: lerp(marginX, Math.max(marginX + 10, vw - marginX), Math.random()),
    y: lerp(marginTop, Math.max(marginTop + 10, vh - marginBottom), Math.random()),
    z: lerp(-0.62, 0.3, Math.random()),
  };
}

export function resolveBubbleTailSide(posX: number, vw: number): BubbleTailSide {
  if (posX < vw * 0.26) return 'left';
  if (posX > vw * 0.74) return 'right';
  return 'center';
}

export function computeGhostCrownScreenY(params: {
  renderY: number;
  spritePx: number;
  scaleY: number;
  bobOffset: number;
}): number {
  const crownGridY = GHOST_HEAD_CENTER_Y - GHOST_HEAD_R + params.bobOffset;
  const crownFraction = crownGridY / GRID_SIZE;
  return (
    params.renderY +
    0.12 * params.spritePx +
    (crownFraction - 0.62) * params.spritePx * params.scaleY
  );
}

/**
 * Anchors the speech bubble pointer tip firmly above the mascot crown `posX`
 * while shifting only the outer box horizontally to adapt width & respect viewport edges.
 */
export function computeBubbleTransform(params: {
  posX: number;
  crownScreenY: number;
  clampedZ: number;
  depthScale: number;
  tailSide: BubbleTailSide;
  tipRatioX?: number;
  vw: number;
  vh: number;
  isContained?: boolean;
  bubbleWidth?: number;
  bubbleHeight?: number;
}): { opacity: string; transform: string; tipOffsetPx: number } {
  const {
    posX,
    crownScreenY,
    clampedZ,
    depthScale,
    vw,
    vh,
    isContained = false,
    bubbleWidth,
    bubbleHeight,
  } = params;
  const isWide = isContained ? false : vw >= 640;
  const fallbackDim = isWide ? BUBBLE_DIMENSIONS.desktop : BUBBLE_DIMENSIONS.mobile;
  const bubbleW = bubbleWidth && bubbleWidth > 0 ? bubbleWidth : fallbackDim.width;
  const bubbleH = bubbleHeight && bubbleHeight > 0 ? bubbleHeight : fallbackDim.height;

  const bubbleScale = clamp(depthScale, 0.5, 1.34);
  const edgeMarginX = isContained ? 10 : Math.max(6, Math.floor(vw * 0.02));
  const scaledW = bubbleW * bubbleScale;
  const minBx = edgeMarginX;
  const maxBx = Math.max(minBx, vw - edgeMarginX - scaledW);
  const idealBx = posX - scaledW * 0.5;
  const finalBx = clamp(idealBx, minBx, maxBx);

  const tipOffsetPx = clamp(
    (posX - finalBx) / Math.max(0.25, bubbleScale),
    16,
    Math.max(16, bubbleW - 16),
  );

  const scaledH = bubbleH * bubbleScale;
  const rawAnchorY = crownScreenY + 2.0 * bubbleScale;
  const minAnchorY = isContained ? 4 + scaledH : 12 + scaledH;
  const maxAnchorY = isContained ? vh - 12 : vh - 120;
  const clampedAnchorY = clamp(rawAnchorY, minAnchorY, Math.max(minAnchorY, maxAnchorY));
  const finalBy = clampedAnchorY - bubbleH;

  const opacity = clampedZ < -0.15 ? Math.max(0.7, 1 + clampedZ * 0.25) : 1;

  return {
    opacity: opacity.toFixed(2),
    transform: `translate3d(${finalBx.toFixed(1)}px, ${finalBy.toFixed(1)}px, 0) scale(${bubbleScale.toFixed(3)})`,
    tipOffsetPx,
  };
}

/**
 * Draws silky sub-frame interpolated cartoon motion blur from the snapshot ring buffer.
 */
export interface GhostFrameTransformResult {
  renderY: number;
  tiltDeg: number;
  scaleX: number;
  scaleY: number;
}

export function applyGhostDomTransforms(params: {
  state: GhostKinematicState;
  step: StepBehaviorResult;
  elapsed: number;
  clampedZ: number;
  depthScale: number;
  vw: number;
  vh: number;
  wrapper: HTMLDivElement;
  canvas: HTMLCanvasElement;
  blurCanvas: HTMLCanvasElement | null;
  blurCtx: CanvasRenderingContext2D | null;
  blurRing: MotionBlurRingBuffer;
  tintCanvas: HTMLCanvasElement | null;
  tintCtx: CanvasRenderingContext2D | null;
  fxState: EtherealFxState;
  bubbleWrapEl: HTMLDivElement | null;
  tipOffsetRef: MutableRefObject<number | null>;
  activeBubbleMeta: RetroBubbleMeta | null;
  elevatedOverlay?: boolean;
  spritePx: number;
  bobOffset: number;
  tiltMult: number;
  motionBlurMult: number;
  auraHeat: number;
  angryAuraRgb: RgbColor;
  isContained?: boolean;
  bubbleWidth?: number;
  bubbleHeight?: number;
}): GhostFrameTransformResult {
  const {
    state,
    step,
    elapsed,
    clampedZ,
    depthScale,
    vw,
    vh,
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
    elevatedOverlay = false,
    spritePx,
    bobOffset,
    tiltMult,
    motionBlurMult,
    auraHeat,
    angryAuraRgb,
    isContained = false,
    bubbleWidth,
    bubbleHeight,
  } = params;

  const speed = Math.hypot(state.smoothVelX, state.smoothVelY);
  const speedZ = Math.abs(state.smoothVelZ);
  const vanishAmt = step.vanishAmount;
  const totalMotion =
    speed +
    speedZ * 420 +
    (vanishAmt > 0.02 && vanishAmt < 0.96 ? 520 * Math.sin(vanishAmt * Math.PI) : 0);

  const vanishStretch = vanishAmt * 0.16;
  const dashStretch = clamp(speed / 2400, 0, 0.14) + vanishStretch;
  const angryLiftStretch = step.angryBlend * 0.055;
  const tiltDeg =
    vanishAmt > 0.65
      ? clamp(state.smoothVelX * 0.012 * tiltMult + step.rightTiltDeg, -14, 14)
      : clamp((state.smoothVelX * 0.02 + step.spineBend * 3.5) * tiltMult + step.rightTiltDeg, -22, 22);
  const jellySquash = clamp(step.jellySquash + step.rightStretch * 0.35, -0.18, 0.18);
  const scaleX = depthScale * (1 - jellySquash * 0.55 + dashStretch * 0.65 - angryLiftStretch * 0.45);
  const scaleY = depthScale * (1 + jellySquash * 0.72 - dashStretch * 0.35 + angryLiftStretch);
  const renderY = state.posY + step.rightHopPx * depthScale;

  const vanishBlurPx = Math.pow(vanishAmt, 0.85) * 5.2;
  const wrapperOpacity = smoothstep(0.97, 0.04, vanishAmt);
  const filterParts: string[] = [];
  if (vanishBlurPx > 0.06) {
    filterParts.push(`blur(${vanishBlurPx.toFixed(2)}px)`);
  }
  if (step.angryBlend > 0.03 && wrapperOpacity > 0.05 && auraHeat > 0.05) {
    const glowAmt = step.angryBlend * wrapperOpacity * Math.min(1.4, auraHeat);
    filterParts.push(
      `drop-shadow(0 0 ${(11 * glowAmt).toFixed(1)}px rgba(${angryAuraRgb[0]}, ${angryAuraRgb[1]}, ${angryAuraRgb[2]}, ${(0.62 * glowAmt).toFixed(2)}))`,
    );
  }

  wrapper.style.opacity = wrapperOpacity.toFixed(3);
  wrapper.style.filter = filterParts.length > 0 ? filterParts.join(' ') : 'none';
  wrapper.style.transformOrigin = '50% 62%';
  wrapper.style.transform = `translate3d(${state.posX.toFixed(1)}px, ${renderY.toFixed(1)}px, 0) rotate(${tiltDeg.toFixed(2)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
  wrapper.style.zIndex = elevatedOverlay ? '55' : clampedZ > 0.35 ? '25' : '20';

  const slot = blurRing.slots[blurRing.head];
  if (slot) {
    if (slot.ctx) {
      slot.ctx.clearRect(0, 0, GRID_SIZE, GRID_SIZE);
      if (vanishAmt < 0.96) {
        slot.ctx.drawImage(canvas, 0, 0);
      }
    }
    slot.x = state.posX;
    slot.y = renderY;
    slot.rot = (tiltDeg * Math.PI) / 180;
    slot.sx = scaleX;
    slot.sy = scaleY;
    slot.speed = speed + speedZ * 420 + (vanishAmt > 0.06 ? 480 : 0);
    slot.valid = vanishAmt < 0.96;
    blurRing.head = (blurRing.head + 1) % HISTORY_FRAMES;
  }

  if (blurCtx && blurCanvas) {
    renderMotionAndHeatBlur({
      blurCtx,
      blurCanvas,
      spriteCanvas: canvas,
      tintCanvas,
      tintCtx,
      fxState,
      historyBuffers: blurRing.slots,
      historyHead: blurRing.head,
      baseSizePx: spritePx,
      totalMotion,
      motionBlurMult,
      angryBlend: step.angryBlend,
      vanishAmount: vanishAmt,
      auraHeat,
      angryAuraRgb,
      elapsed,
      posX: state.posX,
      posY: renderY,
      tiltDeg,
      scaleX,
      scaleY,
      depthScale,
    });
  }

  if (bubbleWrapEl) {
    bubbleWrapEl.style.zIndex = elevatedOverlay ? '60' : '30';
    if (activeBubbleMeta) {
      const isSubtitle = activeBubbleMeta.variant === 'subtitle';
      const crownScreenY = computeGhostCrownScreenY({
        renderY: isSubtitle ? state.posY : renderY,
        spritePx,
        scaleY: isSubtitle ? depthScale : scaleY,
        bobOffset: isSubtitle ? 0 : bobOffset,
      });
      const layout = computeBubbleTransform({
        posX: state.posX,
        crownScreenY,
        clampedZ,
        depthScale,
        tailSide: activeBubbleMeta.tailSide,
        vw,
        vh,
        isContained,
        bubbleWidth,
        bubbleHeight,
      });
      tipOffsetRef.current = layout.tipOffsetPx;
      bubbleWrapEl.style.opacity = layout.opacity;
      bubbleWrapEl.style.transform = layout.transform;
    } else {
      bubbleWrapEl.style.opacity = '0';
    }
  }

  return { renderY, tiltDeg, scaleX, scaleY };
}
