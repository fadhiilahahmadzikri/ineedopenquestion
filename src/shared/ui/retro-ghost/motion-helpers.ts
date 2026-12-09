import { resolveBubbleTipRatioX } from './bubble-mask';
import {
  BUBBLE_DIMENSIONS,
  GRID_SIZE,
  TRAIL_COUNT,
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

export interface TrailSnapshot {
  x: number;
  y: number;
  rot: number;
  sx: number;
  sy: number;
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

/**
 * Measures the home center point from an anchor element or falls back to
 * balanced viewport center coordinates.
 */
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

/**
 * Computes bounded horizontal patrol limits along an inline header/question strip
 * so the mascot only strolls left and right above the target content.
 */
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

/**
 * Picks a wandering destination spanning upper corners, lower flanks, and Z depth,
 * or constrained strictly left-to-right when inside strip confinement mode.
 */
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

  const marginX = clamp(vw * 0.12, 56, 120);
  const marginTop = clamp(vh * 0.11, 68, 120);
  const marginBottom = clamp(vh * 0.15, 96, 150);

  return {
    x: lerp(marginX, Math.max(marginX + 10, vw - marginX), Math.random()),
    y: lerp(marginTop, Math.max(marginTop + 10, vh - marginBottom), Math.random()),
    z: lerp(-0.76, 0.34, Math.random()),
  };
}

/**
 * Selects centered head-crown tail by default and flips toward inner side only
 * near viewport edges to keep the bubble safely inside screen bounds.
 */
export function resolveBubbleTailSide(posX: number, vw: number): BubbleTailSide {
  if (posX < vw * 0.26) return 'left';
  if (posX > vw * 0.74) return 'right';
  return 'center';
}

/**
 * Computes exact CSS Y coordinate of the ghost head top crown (grid y = 16.5 + bobOffset),
 * accounting for transformOrigin ('50% 62%') and live bounce/depth scaleY.
 */
export function computeGhostCrownScreenY(params: {
  renderY: number;
  spritePx: number;
  scaleY: number;
  bobOffset: number;
}): number {
  const crownGridY = 16.5 + params.bobOffset;
  const crownFraction = crownGridY / GRID_SIZE;
  return params.renderY + 0.12 * params.spritePx + (crownFraction - 0.62) * params.spritePx * params.scaleY;
}

/**
 * Computes clamped screen position and perspective scale for the speech bubble so
 * its tail stays locked snugly on the mascot head crown without clipping off-screen.
 */
export function computeBubbleTransform(params: {
  posX: number;
  crownScreenY: number;
  clampedZ: number;
  depthScale: number;
  tailSide: BubbleTailSide;
  tipRatioX: number;
  vw: number;
  vh: number;
  isContained?: boolean;
  bubbleWidth?: number;
  bubbleHeight?: number;
}): { opacity: string; transform: string } {
  const {
    posX,
    crownScreenY,
    clampedZ,
    depthScale,
    tailSide,
    tipRatioX,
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

  const bubbleScale = clamp(depthScale, 0.48, 1.36);

  const anchorOffsetX =
    tailSide === 'center' ? 0 : (tailSide === 'left' ? 10 : -10) * depthScale;
  const anchorX = posX + anchorOffsetX;
  // Offset slightly below the 1px tip border (row 48 of 50) so the tip visually kisses the crown.
  const anchorY = crownScreenY + 2.5 * bubbleScale;

  const edgeMarginX = isContained ? 12 : Math.max(4, Math.floor(vw * 0.02));
  const scaledLeftOverhang = bubbleW * tipRatioX * bubbleScale;
  const scaledRightOverhang = bubbleW * (1 - tipRatioX) * bubbleScale;
  const minAnchorX = edgeMarginX + scaledLeftOverhang;
  const maxAnchorX = vw - edgeMarginX - scaledRightOverhang;
  const clampedAnchorX = clamp(anchorX, minAnchorX, Math.max(minAnchorX, maxAnchorX));

  const scaledH = bubbleH * bubbleScale;
  const minAnchorY = isContained ? 4 + scaledH : 12 + scaledH;
  const maxAnchorY = isContained ? vh - 12 : vh - 120;
  const clampedAnchorY = clamp(anchorY, minAnchorY, Math.max(minAnchorY, maxAnchorY));

  const finalBx = clampedAnchorX - bubbleW * tipRatioX;
  const finalBy = clampedAnchorY - bubbleH;
  const opacity = clampedZ < -0.15 ? Math.max(0.68, 1 + clampedZ * 0.28) : 1;

  return {
    opacity: opacity.toFixed(2),
    transform: `translate3d(${finalBx.toFixed(1)}px, ${finalBy.toFixed(1)}px, 0) scale(${bubbleScale.toFixed(3)})`,
  };
}

/**
 * Applies GPU transform updates for the main ghost sprite, 4-layer motion-blur
 * afterimages, speedline streak, and attached speech bubble.
 */
export function applyGhostDomTransforms(params: {
  state: GhostKinematicState;
  step: StepBehaviorResult;
  clampedZ: number;
  depthScale: number;
  vw: number;
  vh: number;
  wrapper: HTMLDivElement;
  canvas: HTMLCanvasElement;
  trailWraps: (HTMLDivElement | null)[];
  trailCanvases: (HTMLCanvasElement | null)[];
  trailHistory: TrailSnapshot[];
  streakEl: HTMLDivElement | null;
  bubbleWrapEl: HTMLDivElement | null;
  activeBubbleMeta: RetroBubbleMeta | null;
  elevatedOverlay?: boolean;
  spritePx: number;
  bobOffset: number;
  isContained?: boolean;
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
    trailWraps,
    trailCanvases,
    trailHistory,
    streakEl,
    bubbleWrapEl,
    activeBubbleMeta,
    elevatedOverlay = false,
    spritePx,
    bobOffset,
    isContained = false,
  } = params;

  const vyWithHop = state.velY + step.hopVelY;
  const effectiveSpeed = Math.hypot(state.velX, vyWithHop) + Math.abs(state.velZ) * 180;
  const hRatio = effectiveSpeed > 1 ? Math.abs(state.velX) / effectiveSpeed : 1;
  const vRatio = effectiveSpeed > 1 ? Math.abs(vyWithHop) / effectiveSpeed : 0;
  const dashStretch = clamp(effectiveSpeed / 1900, 0, 0.24);
  const tiltDeg = clamp(state.smoothVelX * 0.022, -14, 14) + step.rightTiltDeg;
  const squishFactor = clamp(step.rightStretch, -0.1, 0.1);
  const scaleX =
    depthScale * (1 + dashStretch * hRatio - dashStretch * 0.35 * vRatio - squishFactor * 0.85);
  const scaleY =
    depthScale * (1 + dashStretch * 0.78 * vRatio - dashStretch * 0.4 * hRatio + squishFactor);
  const renderY = state.posY + step.rightHopPx * depthScale;

  wrapper.style.transformOrigin = '50% 62%';
  wrapper.style.transform = `translate3d(${state.posX.toFixed(1)}px, ${renderY.toFixed(1)}px, 0) rotate(${tiltDeg.toFixed(2)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
  wrapper.style.zIndex = elevatedOverlay ? '55' : clampedZ > 0.35 ? '25' : '20';

  trailHistory.unshift({ x: state.posX, y: renderY, rot: tiltDeg, sx: scaleX, sy: scaleY });
  if (trailHistory.length > TRAIL_COUNT * 2 + 2) trailHistory.pop();

  const showTrail =
    step.isDashMotion || effectiveSpeed > 110 || state.rightBounceProgress < 0.88;
  const frameStride = step.isDashMotion || effectiveSpeed > 650 ? 1 : 2;

  for (let i = 0; i < TRAIL_COUNT; i++) {
    const tWrap = trailWraps[i];
    const tCanvas = trailCanvases[i];
    const snap = trailHistory[(i + 1) * frameStride] ?? trailHistory[i + 1];
    if (!tWrap || !tCanvas) continue;

    if (showTrail && snap) {
      const tCtx = tCanvas.getContext('2d');
      if (tCtx) {
        tCtx.clearRect(0, 0, GRID_SIZE, GRID_SIZE);
        tCtx.drawImage(canvas, 0, 0);
      }
      const intensity = step.isDashMotion ? 1.0 : clamp(effectiveSpeed / 460, 0.35, 1);
      const alpha = clamp(intensity * (0.44 - i * 0.08), 0.1, 0.44);
      tWrap.style.zIndex = elevatedOverlay ? '54' : '10';
      tWrap.style.opacity = alpha.toFixed(2);
      tWrap.style.transform = `translate3d(${snap.x.toFixed(1)}px, ${snap.y.toFixed(1)}px, 0) rotate(${snap.rot.toFixed(2)}deg) scale(${snap.sx.toFixed(3)}, ${snap.sy.toFixed(3)})`;
    } else {
      tWrap.style.opacity = '0';
    }
  }

  if (streakEl) {
    if (showTrail && effectiveSpeed > 210) {
      const angle = Math.atan2(vyWithHop, state.velX) * (180 / Math.PI);
      streakEl.style.opacity = clamp(effectiveSpeed / 820, 0.22, 0.8).toFixed(2);
      streakEl.style.transform = `translate3d(${(state.posX - 86).toFixed(1)}px, ${renderY.toFixed(1)}px, 0) rotate(${angle.toFixed(1)}deg) scaleX(${clamp(effectiveSpeed / 520, 0.75, 1.85).toFixed(2)})`;
    } else {
      streakEl.style.opacity = '0';
    }
  }

  if (bubbleWrapEl) {
    bubbleWrapEl.style.zIndex = elevatedOverlay ? '60' : '30';
    if (activeBubbleMeta) {
      const tailSide = activeBubbleMeta.tailSide;
      const tipRatioX = resolveBubbleTipRatioX(tailSide);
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
        tailSide,
        tipRatioX,
        vw,
        vh,
        isContained,
        bubbleWidth: bubbleWrapEl.offsetWidth || undefined,
        bubbleHeight: bubbleWrapEl.offsetHeight || undefined,
      });
      bubbleWrapEl.style.opacity = layout.opacity;
      bubbleWrapEl.style.transform = layout.transform;
    } else {
      bubbleWrapEl.style.opacity = '0';
    }
  }
}
