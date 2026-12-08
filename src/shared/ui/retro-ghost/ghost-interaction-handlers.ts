import type { RefObject } from 'react';
import type { BubbleVariant, RetroGhostConfinement } from './constants';
import type { GhostKinematicState } from './ghost-behavior-state';
import { triggerSpoofSequence } from './ghost-behavior-stepper';
import {
  isInteractiveGhostUiTarget,
  isOverlayDialogOpen,
  type GhostStripBounds,
} from './motion-helpers';
import { clamp } from './palette';
import { spawnAnimeSmokeBurst, type SmokeFxState } from './smoke-fx';
import type { RetroSoundEngine } from './sound-engine';

interface GhostWindowListenersParams {
  state: GhostKinematicState;
  fxState: SmokeFxState;
  soundEngine: RetroSoundEngine;
  decoyEnabledRef: RefObject<boolean>;
  soundEnabledRef: RefObject<boolean>;
  confinementRef: RefObject<RetroGhostConfinement>;
  getStripBounds: () => GhostStripBounds | null;
  updateHomeAnchor: () => void;
  resizeFxCanvas: () => void;
  clearBubble: () => void;
  spawnBubble: (variant: BubbleVariant) => void;
}

export function attachGhostWindowListeners({
  state,
  fxState,
  soundEngine,
  decoyEnabledRef,
  soundEnabledRef,
  confinementRef,
  getStripBounds,
  updateHomeAnchor,
  resizeFxCanvas,
  clearBubble,
  spawnBubble,
}: GhostWindowListenersParams): () => void {
  let lastMouseClient: { x: number; y: number } | null = null;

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
    if (
      !state.pointerActive &&
      Math.hypot(e.clientX - lastMouseClient.x, e.clientY - lastMouseClient.y) <= 4
    ) {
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
    const stripBounds = getStripBounds();
    if (stripBounds) {
      state.posX = clamp(state.posX, stripBounds.left, stripBounds.right);
      state.posY = clamp(state.posY, stripBounds.minY, stripBounds.maxY);
    } else {
      state.posX = clamp(state.posX, 56, Math.max(56, vw - 56));
      state.posY = clamp(state.posY, 72, Math.max(72, vh - 96));
    }
  };

  window.addEventListener('mousemove', handleMouseMove, { passive: true });
  window.addEventListener('mousedown', handleMouseDown);
  window.addEventListener('touchstart', handleTouchStart, { passive: true });
  window.addEventListener('touchmove', handleTouchMove, { passive: true });
  window.addEventListener('touchend', handleTouchEnd, { passive: true });
  window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
  window.addEventListener('resize', handleResize);
  window.addEventListener('scroll', updateHomeAnchor, { passive: true });

  return () => {
    window.removeEventListener('mousemove', handleMouseMove);
    window.removeEventListener('mousedown', handleMouseDown);
    window.removeEventListener('touchstart', handleTouchStart);
    window.removeEventListener('touchmove', handleTouchMove);
    window.removeEventListener('touchend', handleTouchEnd);
    window.removeEventListener('touchcancel', handleTouchEnd);
    window.removeEventListener('resize', handleResize);
    window.removeEventListener('scroll', updateHomeAnchor);
  };
}
