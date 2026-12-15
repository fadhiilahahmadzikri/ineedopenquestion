'use client';

import {
  ACTIVE_INTENT_TRANSITION_PALETTE_ID,
  INTENT_TRANSITION_CONFIG,
  INTENT_TRANSITION_PALETTES,
} from '@/shared/config';
import { IntentTransitionRootAtom } from './atoms';
import { CometTransitionCanvasMolecule } from './molecules';
import type { IntentTransitionCurtainProps } from './types';

export interface IntentTransitionCurtainMasterProps extends IntentTransitionCurtainProps {
  active?: boolean;
}

/**
 * Config-driven Blue Cosmic Comet Intent Transition master organism.
 * Uses only `INTENT_TRANSITION_PALETTES` tokens from `@/shared/config` and
 * coordinates WebGL rendering, reduced motion, pointer isolation, and CSS fallback.
 */
export function IntentTransitionCurtain({
  triggerKey,
  active = triggerKey > 0,
  mode = 'fixed',
  durationMs = INTENT_TRANSITION_CONFIG.DURATION_MS,
  interactiveFollow = true,
  soundEnabled = INTENT_TRANSITION_CONFIG.AUDIO_SFX_ENABLED,
  paletteId = ACTIVE_INTENT_TRANSITION_PALETTE_ID,
  onMidpoint,
  onPhaseChange,
  onComplete,
  className,
}: IntentTransitionCurtainMasterProps) {
  const palette = INTENT_TRANSITION_PALETTES[paletteId];

  return (
    <IntentTransitionRootAtom mode={mode} active={active} className={className}>
      <CometTransitionCanvasMolecule
        triggerKey={triggerKey}
        durationMs={durationMs}
        interactiveFollow={interactiveFollow}
        soundEnabled={soundEnabled}
        palette={palette}
        onMidpoint={onMidpoint}
        onPhaseChange={onPhaseChange}
        onComplete={onComplete}
      />
    </IntentTransitionRootAtom>
  );
}
