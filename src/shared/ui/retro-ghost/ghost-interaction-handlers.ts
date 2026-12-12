import type { RefObject } from 'react';
import type { BubbleVariant, RetroGhostConfinement } from './constants';
import type { EtherealFxState } from './ethereal-fx-renderer';
import { spawnEtherealWake } from './ethereal-fx-renderer';
import type {
  GhostKinematicState,
  StepBehaviorEffects,
  StripBoundsBox,
} from './ghost-behavior-state';
import { startSmoothGlide, triggerSpoofSequence } from './ghost-behavior-state';
import {
  isInteractiveGhostUiTarget,
  isOverlayDialogOpen,
  pickWanderTarget,
} from './motion-helpers';
import { clamp } from './palette';
import type { RetroSoundEngine } from './sound-engine';

interface GhostWindowListenersParams {
  state: GhostKinematicState;
  fxState: EtherealFxState;
  soundEngine: RetroSoundEngine;
  decoyEnabledRef: RefObject<boolean>;
  soundEnabledRef: RefObject<boolean>;
  mistDensityRef: RefObject<number>;
  confinementRef: RefObject<RetroGhostConfinement>;
  getStripBounds: () => StripBoundsBox | null;
  updateHomeAnchor: () => void;
  resizeFxCanvas: () => void;
  effects: StepBehaviorEffects;
  spawnBubble: (variant: BubbleVariant) => void;
}

export function attachGhostWindowListeners({
  state,
  fxState,
  soundEngine,
  decoyEnabledRef,
  soundEnabledRef,
  mistDensityRef,
  confinementRef,
  getStripBounds,
  updateHomeAnchor,
  resizeFxCanvas,
  effects,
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
    soundEngine.markUserGesture();
    if (!decoyEnabledRef.current || isOverlayDialogOpen()) return;
    if (isInteractiveGhostUiTarget(e.target)) return;

    const touch = e.touches[0];
    if (!touch) return;
    state.pointerTouchDown = true;
    state.dynSquash.impulse(0.9);
    soundEngine.playJellyBounce(soundEnabledRef.current, 1.0);
    spawnEtherealWake({
      fxState,
      originX: state.posX,
      originY: state.posY + 12,
      dirX: 0,
      dirY: -1,
      depthScale: 0.9,
      mode: 'trail',
      mistDensity: mistDensityRef.current,
    });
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

  const handlePointerUnlock = () => {
    soundEngine.markUserGesture();
  };

  const handleMouseDown = (e: MouseEvent) => {
    soundEngine.markUserGesture();
    if (isOverlayDialogOpen() || isInteractiveGhostUiTarget(e.target)) return;

    state.clickReactionCount += 1;
    const isSpoofActive =
      state.mode === 'spoof-prep' || state.mode === 'spoof-close' || state.mode === 'spoof-hold';
    const shouldSpoof =
      confinementRef.current !== 'strip' &&
      !isSpoofActive &&
      (!decoyEnabledRef.current || state.clickReactionCount % 2 === 0);

    if (shouldSpoof) {
      state.pointerActive = false;
      triggerSpoofSequence(state, window.innerWidth, window.innerHeight, effects);
      return;
    }

    if (confinementRef.current !== 'strip' && Math.random() < 0.45) {
      const target = pickWanderTarget(window.innerWidth, window.innerHeight, getStripBounds());
      startSmoothGlide(
        state,
        target.x,
        target.y,
        target.z,
        performance.now() / 1000,
        window.innerWidth,
        window.innerHeight,
        effects,
      );
      return;
    }

    state.dynSquash.impulse(1.0);
    soundEngine.playJellyBounce(soundEnabledRef.current, 1.0);
    spawnEtherealWake({
      fxState,
      originX: state.posX,
      originY: state.posY + 12,
      dirX: 0,
      dirY: -1,
      depthScale: 1.0,
      mode: 'trail',
      mistDensity: mistDensityRef.current,
    });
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
      state.goalX = clamp(state.goalX, stripBounds.left, stripBounds.right);
      state.goalY = clamp(state.goalY, stripBounds.minY, stripBounds.maxY);
      state.dynX.reset(clamp(state.dynX.y, stripBounds.left, stripBounds.right));
      state.dynY.reset(clamp(state.dynY.y, stripBounds.minY, stripBounds.maxY));
    } else {
      state.goalX = clamp(state.goalX, 56, Math.max(56, vw - 56));
      state.goalY = clamp(state.goalY, 72, Math.max(72, vh - 96));
    }
  };

  window.addEventListener('pointerdown', handlePointerUnlock, { passive: true });
  window.addEventListener('keydown', handlePointerUnlock, { passive: true });
  window.addEventListener('mousemove', handleMouseMove, { passive: true });
  window.addEventListener('mousedown', handleMouseDown);
  window.addEventListener('touchstart', handleTouchStart, { passive: true });
  window.addEventListener('touchmove', handleTouchMove, { passive: true });
  window.addEventListener('touchend', handleTouchEnd, { passive: true });
  window.addEventListener('touchcancel', handleTouchEnd, { passive: true });
  window.addEventListener('resize', handleResize);
  window.addEventListener('scroll', updateHomeAnchor, { passive: true });

  return () => {
    window.removeEventListener('pointerdown', handlePointerUnlock);
    window.removeEventListener('keydown', handlePointerUnlock);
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
