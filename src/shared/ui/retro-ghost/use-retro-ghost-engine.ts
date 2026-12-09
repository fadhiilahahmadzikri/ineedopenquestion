'use client';

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import {
  DEFAULT_DECOY_IDLE_TIMEOUT_MS,
  DEFAULT_FOG_COLOR,
  DEFAULT_GHOST_COLOR,
  DEFAULT_IDLE_MESSAGES,
  DEFAULT_SPOOF_MESSAGES,
  type ExternalGhostBubble,
  type RetroBubbleMeta,
  type RetroGhostConfinement,
  type RetroGhostPositioning,
  type RetroGhostSize,
} from './constants';
import {
  mountGhostCanvasRuntime,
  type GhostEngineLiveConfig,
  type GhostLipSyncBridge,
} from './ghost-runtime';
import { hexToRgb } from './palette';
import { createRetroSoundEngine, type RetroSoundEngine } from './sound-engine';
import type { GhostEmotion, GhostEmotionMode, VisemeKey } from './viseme';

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
  emotion?: GhostEmotionMode;
  waitingSleep?: boolean;
  allowLegacyAndMouthlessVariations?: boolean;
  anchorRef: RefObject<HTMLElement | null>;
  containerRef?: RefObject<HTMLElement | null>;
}

/**
 * React bridge binding refs, props, and sound triggers to the imperative 2.5D ghost runtime.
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
  emotion = 'auto',
  waitingSleep = false,
  allowLegacyAndMouthlessVariations = true,
  anchorRef,
  containerRef,
}: UseRetroGhostEngineOptions) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const blurCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bubbleWrapRef = useRef<HTMLDivElement | null>(null);
  const tipOffsetRef = useRef<number | null>(null);

  const cfgRef = useRef<GhostEngineLiveConfig>({
    targetRgb: hexToRgb(color),
    fogRgb: hexToRgb(fogColorHex),
    wanderEnabled,
    size,
    decoyIdleTimeoutMs,
    idleMessages,
    spoofMessages,
    voiceReactive,
    voiceLevel,
    positioning,
    elevatedOverlay,
    externalBubble,
    emotion,
    waitingSleep,
    allowLegacyAndMouthlessVariations,
  });
  const decoyEnabledRef = useRef(decoyEnabled);
  const soundEnabledRef = useRef(soundEnabled);
  const enableBubbleRef = useRef(enableBubble);
  const confinementRef = useRef(confinement);
  const lipSyncRef = useRef<GhostLipSyncBridge>({
    typingViseme: 'REST',
    typingEnergy: 0,
    isTyping: false,
  });

  const soundEngineRef = useRef<RetroSoundEngine | null>(null);
  const activeBubbleMetaRef = useRef<RetroBubbleMeta | null>(null);
  const activeEmotionRef = useRef<GhostEmotion>('happy');
  const [activeBubble, setActiveBubble] = useState<RetroBubbleMeta | null>(null);
  const [activeEmotion, setActiveEmotion] = useState<GhostEmotion>('happy');

  useEffect(() => {
    cfgRef.current = {
      targetRgb: hexToRgb(color),
      fogRgb: hexToRgb(fogColorHex),
      wanderEnabled,
      size,
      decoyIdleTimeoutMs,
      idleMessages,
      spoofMessages,
      voiceReactive,
      voiceLevel,
      positioning,
      elevatedOverlay,
      externalBubble,
      emotion,
      waitingSleep,
      allowLegacyAndMouthlessVariations,
    };
    decoyEnabledRef.current = decoyEnabled;
    soundEnabledRef.current = soundEnabled;
    confinementRef.current = confinement;
  });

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

  const handleTypeChar = useCallback((ch: string, charIndex: number, emo: GhostEmotion) => {
    soundEngineRef.current?.playTypeBlip(soundEnabledRef.current, ch, charIndex, emo);
  }, []);

  const handleTypingViseme = useCallback(
    (viseme: VisemeKey, energy: number, isTyping: boolean) => {
      lipSyncRef.current.typingViseme = viseme;
      lipSyncRef.current.typingEnergy = energy;
      lipSyncRef.current.isTyping = isTyping;
    },
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return;

    const soundEngine = createRetroSoundEngine();
    soundEngineRef.current = soundEngine;

    const unmountRuntime = mountGhostCanvasRuntime({
      canvas,
      wrapper,
      fxCanvas: fxCanvasRef.current,
      blurCanvas: blurCanvasRef.current,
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
      onBubbleChange: setActiveBubble,
      onEmotionChange: setActiveEmotion,
    });

    return () => {
      unmountRuntime();
      soundEngine.dispose();
      soundEngineRef.current = null;
    };
  }, [anchorRef, containerRef]);

  return {
    wrapperRef,
    canvasRef,
    fxCanvasRef,
    blurCanvasRef,
    bubbleWrapRef,
    tipOffsetRef,
    activeBubble,
    activeEmotion,
    handleBubbleOpen,
    handleTypeChar,
    handleTypingViseme,
  };
}
