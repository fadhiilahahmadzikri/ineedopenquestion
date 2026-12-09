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
import type { GhostKinematicState, StepBehaviorResult } from './ghost-behavior-state';
import { clamp, lerp } from './palette';

export interface RoamTarget {
  x: number;
  y: number;
  z: number;
}

export interface GhostStripBounds {
  left: number;
  right: number;
  centerY: number;
  minY: number;
  maxY: number;
}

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

export function createMotionBlurRingBuffer(): MotionBlurRingBuffer {
  const canCreateCanvas = typeof document !== 'undefined';
  const slots: BlurHistorySlot[] = Array.from({ length: HISTORY_FRAMES }, () => {
    const c = canCreateCanvas ? document.createElement('canvas') : ({} as HTMLCanvasElement);
    if (canCreateCanvas) {
      c.width = GRID_SIZE;
      c.height = GRID_SIZE;
    }
    let slotCtx: CanvasRenderingContext2D | null = null;
    if (canCreateCanvas && typeof c.getContext === 'function') {
      try {
        slotCtx = c.getContext('2d', { alpha: true });
      } catch {
        slotCtx = null;
      }
    }
    return {
      canvas: c,
      ctx: slotCtx,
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
function renderInterpolatedMotionBlur(
  blurCtx: CanvasRenderingContext2D | null,
  blurCanvas: HTMLCanvasElement | null,
  ring: MotionBlurRingBuffer,
  spritePx: number,
  speed: number,
  speedZ: number,
): void {
  if (!blurCtx || !blurCanvas) return;
  const totalMotion = speed + speedZ * 420;
  if (totalMotion <= 175) {
    if (ring.hadPixels) {
      blurCtx.clearRect(0, 0, blurCanvas.width, blurCanvas.height);
      ring.hadPixels = false;
    }
    return;
  }

  blurCtx.clearRect(0, 0, blurCanvas.width, blurCanvas.height);
  ring.hadPixels = true;

  const invBlur = 1 / BLUR_PIXEL_RATIO;
  const drawSize = spritePx * invBlur;
  const intensity = clamp((totalMotion - 175) / 640, 0, 1);

  for (let age = HISTORY_FRAMES - 1; age >= 1; age--) {
    const idxA = (ring.head - 1 - age + HISTORY_FRAMES * 2) % HISTORY_FRAMES;
    const idxB = (ring.head - age + HISTORY_FRAMES * 2) % HISTORY_FRAMES;
    const snapA = ring.slots[idxA];
    const snapB = ring.slots[idxB];
    if (!snapA?.valid || !snapB?.valid) continue;

    const subSteps = 2;
    for (let s = 0; s < subSteps; s++) {
      const f = s / subSteps;
      const ix = lerp(snapA.x, snapB.x, f) * invBlur;
      const iy = lerp(snapA.y, snapB.y, f) * invBlur;
      const irot = lerp(snapA.rot, snapB.rot, f);
      const isx = lerp(snapA.sx, snapB.sx, f);
      const isy = lerp(snapA.sy, snapB.sy, f);

      const falloff = 1 - (age - f * 0.5) / HISTORY_FRAMES;
      const alpha = clamp(falloff * falloff * 0.34 * intensity, 0, 0.32);
      if (alpha < 0.015) continue;

      blurCtx.save();
      blurCtx.globalAlpha = alpha;
      blurCtx.translate(ix, iy);
      blurCtx.rotate(irot);
      blurCtx.scale(isx, isy);
      blurCtx.drawImage(snapA.canvas, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
      blurCtx.restore();
    }
  }
}

export function applyGhostDomTransforms(params: {
  state: GhostKinematicState;
  step: StepBehaviorResult;
  clampedZ: number;
  depthScale: number;
  vw: number;
  vh: number;
  wrapper: HTMLDivElement;
  canvas: HTMLCanvasElement;
  blurCanvas: HTMLCanvasElement | null;
  blurCtx: CanvasRenderingContext2D | null;
  blurRing: MotionBlurRingBuffer;
  bubbleWrapEl: HTMLDivElement | null;
  tipOffsetRef: MutableRefObject<number | null>;
  activeBubbleMeta: RetroBubbleMeta | null;
  elevatedOverlay?: boolean;
  spritePx: number;
  bobOffset: number;
  isContained?: boolean;
  bubbleWidth?: number;
  bubbleHeight?: number;
}): void {
  const {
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
    bubbleWrapEl,
    tipOffsetRef,
    activeBubbleMeta,
    elevatedOverlay = false,
    spritePx,
    bobOffset,
    isContained = false,
    bubbleWidth,
    bubbleHeight,
  } = params;

  const speed = Math.hypot(state.smoothVelX, state.smoothVelY);
  const speedZ = Math.abs(state.smoothVelZ);
  const totalMotion = speed + speedZ * 420;
  const dashStretch = clamp(speed / 2400, 0, 0.14);
  const tiltDeg = clamp(state.smoothVelX * 0.02 + step.spineBend * 3.5 + step.rightTiltDeg, -16, 16);
  const jellySquash = clamp(step.jellySquash + step.rightStretch * 0.35, -0.18, 0.18);
  const scaleX = depthScale * (1 - jellySquash * 0.55 + dashStretch * 0.65);
  const scaleY = depthScale * (1 + jellySquash * 0.72 - dashStretch * 0.35);
  const renderY = state.posY + step.rightHopPx * depthScale;

  wrapper.style.transformOrigin = '50% 62%';
  wrapper.style.transform = `translate3d(${state.posX.toFixed(1)}px, ${renderY.toFixed(1)}px, 0) rotate(${tiltDeg.toFixed(2)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
  wrapper.style.zIndex = elevatedOverlay ? '55' : clampedZ > 0.35 ? '25' : '20';

  if (totalMotion > 45 || blurRing.hadPixels) {
    const slot = blurRing.slots[blurRing.head];
    if (slot) {
      if (slot.ctx) {
        slot.ctx.clearRect(0, 0, GRID_SIZE, GRID_SIZE);
        slot.ctx.drawImage(canvas, 0, 0);
      }
      slot.x = state.posX;
      slot.y = renderY;
      slot.rot = (tiltDeg * Math.PI) / 180;
      slot.sx = scaleX;
      slot.sy = scaleY;
      slot.speed = totalMotion;
      slot.valid = true;
      blurRing.head = (blurRing.head + 1) % HISTORY_FRAMES;
    }
  }

  renderInterpolatedMotionBlur(blurCtx, blurCanvas, blurRing, spritePx, speed, speedZ);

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
}
