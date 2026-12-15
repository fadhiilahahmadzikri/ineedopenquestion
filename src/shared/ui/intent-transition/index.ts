export { IntentTransitionRootAtom, TransitionBackdropFallbackAtom } from './atoms';
export { CometPopWoodAudioEngine, cometPopWoodSfx } from './comet-audio-engine';
export { CometTransitionCanvasMolecule } from './molecules';
export {
  IntentTransitionCurtain,
  type IntentTransitionCurtainMasterProps,
} from './IntentTransitionCurtain';
export {
  IntentTransitionProvider,
  useOptionalIntentTransition,
  useSyncIntentTransitionEnabled,
  type IntentTransitionContextValue,
  type RunIntentTransitionOptions,
} from './IntentTransitionProvider';
export {
  CometTransitionSimulation,
  clamp,
  computeGranularPhase,
  smoothstep,
} from './comet-simulation';
export type {
  CometFrameRenderParams,
  CometSfxCueKey,
  CometViewportBounds,
  IntentTransitionCallbacks,
  IntentTransitionCurtainProps,
  IntentTransitionPhase,
} from './types';
