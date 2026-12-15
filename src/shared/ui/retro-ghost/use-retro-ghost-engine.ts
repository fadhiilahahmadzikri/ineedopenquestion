import type React from 'react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MASCOT_PHRASES,
  type MascotStudioConfig,
  type MascotVowel,
} from '@/shared/config';
import {
  DEFAULT_DECOY_IDLE_TIMEOUT_MS,
  DEFAULT_FOG_COLOR,
  DEFAULT_GHOST_SIZE,
  type ExternalGhostBubble,
  type RetroBubbleMeta,
  type RetroGhostCommand,
  type RetroGhostConfinement,
  type RetroGhostPositioning,
  type RetroGhostSize,
} from './constants';
import {
  mountGhostCanvasRuntime,
  type GhostEngineLiveConfig,
  type GhostLipSyncBridge,
} from './ghost-runtime';
import { useStudioMascotConfig } from './mascot-studio-context';
import { hexToRgb } from './palette';
import { createRetroSoundEngine, type RetroSoundEngine } from './sound-engine';
import type { GhostEmotion, GhostEyeStyle, MouthVisemeKey } from './viseme';

export interface UseRetroGhostEngineOptions {
  color?: string;
  fogColorHex?: string;
  decoyEnabled?: boolean;
  wanderEnabled?: boolean;
  soundEnabled?: boolean;
  enableBubble?: boolean;
  size?: RetroGhostSize;
  decoyIdleTimeoutMs?: number;
  confinement?: RetroGhostConfinement;
  voiceReactive?: boolean;
  voiceLevel?: number;
  positioning?: RetroGhostPositioning;
  elevatedOverlay?: boolean;
  externalBubble?: ExternalGhostBubble | null;
  eyeStyle?: GhostEyeStyle;
  idleMessages?: readonly string[];
  waitingSleep?: boolean;
  configOverride?: Partial<MascotStudioConfig>;
  audioAnalyserRef?: React.RefObject<AnalyserNode | null>;
  externalCommandRef?: React.MutableRefObject<((cmd: RetroGhostCommand) => void) | null>;
  manualVowel?: MascotVowel | null;
  onLiveViseme?: (viseme: MouthVisemeKey) => void;
  onConfigPatch?: (patch: Partial<MascotStudioConfig>) => void;
  anchorRef: React.RefObject<HTMLElement | null>;
  containerRef?: React.RefObject<HTMLElement | null>;
}

export function useRetroGhostEngine({
  color,
  fogColorHex = DEFAULT_FOG_COLOR,
  decoyEnabled,
  wanderEnabled,
  soundEnabled,
  enableBubble = true,
  size = DEFAULT_GHOST_SIZE,
  decoyIdleTimeoutMs = DEFAULT_DECOY_IDLE_TIMEOUT_MS,
  confinement = 'viewport',
  voiceReactive = false,
  voiceLevel = 0,
  positioning = 'viewport',
  elevatedOverlay = false,
  externalBubble,
  eyeStyle,
  idleMessages,
  waitingSleep = false,
  configOverride,
  audioAnalyserRef,
  externalCommandRef,
  manualVowel = null,
  onLiveViseme,
  onConfigPatch,
  anchorRef,
  containerRef,
}: UseRetroGhostEngineOptions) {
  const studioContextConfig = useStudioMascotConfig();

  const resolvedStudioConfig = useMemo<MascotStudioConfig>(() => {
    const merged: MascotStudioConfig = {
      ...studioContextConfig,
      ...configOverride,
      palette: configOverride?.palette ?? studioContextConfig.palette,
    };
    if (color !== undefined) merged.color = color;
    if (eyeStyle !== undefined) merged.eyeStyle = eyeStyle;
    if (decoyEnabled !== undefined) {
      merged.decoyEnabled = decoyEnabled;
    }
    return merged;
  }, [color, configOverride, decoyEnabled, eyeStyle, studioContextConfig]);

  const effectiveDecoyEnabled =
    decoyEnabled !== undefined ? decoyEnabled : resolvedStudioConfig.decoyEnabled;
  const effectiveWanderEnabled =
    wanderEnabled !== undefined ? wanderEnabled : resolvedStudioConfig.autoRoam;
  const effectiveSoundEnabled =
    soundEnabled === undefined
      ? resolvedStudioConfig.soundEnabled
      : soundEnabled && resolvedStudioConfig.soundEnabled;

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fxCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const blurCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const eyeGlowCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frontBatsCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const bubbleWrapRef = useRef<HTMLDivElement | null>(null);
  const tipOffsetRef = useRef<number | null>(null);

  const [activeBubble, setActiveBubble] = useState<RetroBubbleMeta | null>(null);
  const [activeEmotion, setActiveEmotion] = useState<GhostEmotion>('angry');

  const cfgRef = useRef<GhostEngineLiveConfig>({
    studioConfig: resolvedStudioConfig,
    targetRgb: hexToRgb(resolvedStudioConfig.color),
    fogRgb: hexToRgb(fogColorHex),
    size,
    decoyIdleTimeoutMs,
    wanderEnabled: effectiveWanderEnabled,
    idleMessages: idleMessages ?? MASCOT_PHRASES.idleByEmotion.angry,
    voiceReactive,
    voiceLevel,
    positioning,
    elevatedOverlay,
    externalBubble,
    waitingSleep,
    manualVowel,
  });

  const decoyEnabledRef = useRef(effectiveDecoyEnabled);
  const soundEnabledRef = useRef(effectiveSoundEnabled);
  const enableBubbleRef = useRef(enableBubble);
  const mistDensityRef = useRef(resolvedStudioConfig.mistDensity);
  const confinementRef = useRef(confinement);
  const lipSyncRef = useRef<GhostLipSyncBridge>({
    typingViseme: 'CLOSED',
    typingEnergy: 0,
    isTyping: false,
    lastTypedChar: '',
    lastTypedTimeMs: 0,
  });

  const soundEngineRef = useRef<RetroSoundEngine | null>(null);
  const activeBubbleMetaRef = useRef<RetroBubbleMeta | null>(null);
  const displayedBubbleRef = useRef<RetroBubbleMeta | null>(null);
  const activeEmotionRef = useRef<GhostEmotion>('angry');
  const idleMessagesRef = useRef(idleMessages);

  const displayedBubble = useMemo<RetroBubbleMeta | null>(() => {
    if (externalBubble === undefined) return activeBubble;
    if (!externalBubble) return null;
    const auraColor =
      activeEmotion === 'angry' && resolvedStudioConfig.angryAuraColor !== 'auto'
        ? resolvedStudioConfig.angryAuraColor
        : resolvedStudioConfig.auraColor;
    return {
      id: externalBubble.id,
      text: externalBubble.text,
      variant: 'subtitle',
      emotion: activeEmotion,
      auraColor,
      angryBubbleColor: resolvedStudioConfig.angryBubbleColor,
      angryBubbleTextColor: resolvedStudioConfig.angryBubbleTextColor,
      darkVoidColor: resolvedStudioConfig.darkVoidColor,
      tailSide: 'center',
      cueStartSec: externalBubble.cueStartSec,
      cueEndSec: externalBubble.cueEndSec,
      words: externalBubble.words,
      currentTimeSec: externalBubble.currentTimeSec,
    };
  }, [
    activeBubble,
    activeEmotion,
    externalBubble,
    resolvedStudioConfig.angryAuraColor,
    resolvedStudioConfig.angryBubbleColor,
    resolvedStudioConfig.angryBubbleTextColor,
    resolvedStudioConfig.auraColor,
    resolvedStudioConfig.darkVoidColor,
  ]);

  useEffect(() => {
    displayedBubbleRef.current = displayedBubble;
  }, [displayedBubble]);

  const onLiveVisemeRef = useRef(onLiveViseme);
  const onConfigPatchRef = useRef(onConfigPatch);
  useEffect(() => {
    idleMessagesRef.current = idleMessages;
  }, [idleMessages]);
  useEffect(() => {
    onLiveVisemeRef.current = onLiveViseme;
  }, [onLiveViseme]);
  useEffect(() => {
    onConfigPatchRef.current = onConfigPatch;
  }, [onConfigPatch]);

  useEffect(() => {
    const emotionPool =
      idleMessages ??
      MASCOT_PHRASES.idleByEmotion[activeEmotionRef.current] ??
      MASCOT_PHRASES.idleByEmotion.angry;
    cfgRef.current = {
      studioConfig: resolvedStudioConfig,
      targetRgb: hexToRgb(resolvedStudioConfig.color),
      fogRgb: hexToRgb(fogColorHex),
      size,
      decoyIdleTimeoutMs,
      wanderEnabled: effectiveWanderEnabled,
      idleMessages: emotionPool,
      voiceReactive,
      voiceLevel,
      positioning,
      elevatedOverlay,
      externalBubble,
      waitingSleep,
      manualVowel,
    };
    decoyEnabledRef.current = effectiveDecoyEnabled;
    soundEnabledRef.current = effectiveSoundEnabled;
    enableBubbleRef.current = enableBubble;
    mistDensityRef.current = resolvedStudioConfig.mistDensity;
    confinementRef.current = confinement;
  }, [
    confinement,
    decoyIdleTimeoutMs,
    effectiveDecoyEnabled,
    effectiveSoundEnabled,
    effectiveWanderEnabled,
    elevatedOverlay,
    enableBubble,
    externalBubble,
    fogColorHex,
    idleMessages,
    manualVowel,
    positioning,
    resolvedStudioConfig,
    size,
    voiceLevel,
    voiceReactive,
    waitingSleep,
  ]);

  const handleBubbleOpen = useCallback(() => {
    soundEngineRef.current?.playBubblePop(soundEnabledRef.current);
  }, []);

  const handleTypeChar = useCallback((ch: string, charIndex: number, emo: GhostEmotion) => {
    lipSyncRef.current.lastTypedChar = ch;
    lipSyncRef.current.lastTypedTimeMs = performance.now();
    soundEngineRef.current?.playTypographicKey(soundEnabledRef.current, ch, charIndex, emo);
  }, []);

  const handleTypingViseme = useCallback(
    (viseme: MouthVisemeKey, energy: number, isTyping: boolean) => {
      lipSyncRef.current.typingViseme = viseme;
      lipSyncRef.current.typingEnergy = energy;
      lipSyncRef.current.isTyping = isTyping;
    },
    [],
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const wrapper = wrapperRef.current;
    if (!canvas || !wrapper) return undefined;

    const soundEngine = createRetroSoundEngine();
    soundEngineRef.current = soundEngine;

    const cleanup = mountGhostCanvasRuntime({
      canvas,
      wrapper,
      fxCanvas: fxCanvasRef.current,
      blurCanvas: blurCanvasRef.current,
      eyeGlowCanvas: eyeGlowCanvasRef.current,
      frontBatsCanvas: frontBatsCanvasRef.current,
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
      onBubbleChange: setActiveBubble,
      onEmotionChange: (next) => {
        cfgRef.current.idleMessages =
          idleMessagesRef.current ??
          MASCOT_PHRASES.idleByEmotion[next] ??
          MASCOT_PHRASES.idleByEmotion.happy;
        setActiveEmotion(next);
      },
      onLiveViseme: (viseme) => onLiveVisemeRef.current?.(viseme),
      onConfigPatch: (patch) => onConfigPatchRef.current?.(patch),
    });

    return () => {
      soundEngineRef.current = null;
      cleanup();
    };
  }, [anchorRef, audioAnalyserRef, containerRef, externalCommandRef]);

  return {
    wrapperRef,
    canvasRef,
    fxCanvasRef,
    blurCanvasRef,
    eyeGlowCanvasRef,
    frontBatsCanvasRef,
    bubbleWrapRef,
    tipOffsetRef,
    activeBubble,
    displayedBubble,
    activeEmotion,
    resolvedStudioConfig,
    handleBubbleOpen,
    handleTypeChar,
    handleTypingViseme,
  };
}
