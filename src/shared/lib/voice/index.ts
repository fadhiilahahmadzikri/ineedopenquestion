export {
  AmbientAudioSource,
  FLUID_AMBIENT_LOBES,
  ambientAudioSource,
  sampleAnalyserVoiceBands,
  sampleIdleFluidBands,
  type AmbientSpectrumFrame,
} from './ambient-audio-source';
export { AudioElementSpectrum, attachAudioElementAnalyser } from './audio-element-spectrum';
export { detectCapabilities, type VoiceCapabilities } from './capabilities';
export {
  VoiceCaptureSession,
  type CaptureResult,
  type CaptureSessionCallbacks,
} from './capture-session';
export { isSpeechEngineAvailable } from './engine-registry';
export type { CaptureStrategy, DegradeReason } from './errors';
export { SPECTRUM_BAR_COUNT, type LevelSample } from './level-meter';
export { baseMime, extensionForMime, pickRecorderMime } from './mime';
export {
  detectBrowserHintTarget,
  queryMicPermission,
  requestMic,
  type BrowserHintTarget,
  type MicFailure,
  type MicPermission,
} from './permission';
export { WebSpeechEngine, type SpeechEngine, type SpeechEvent } from './web-speech-engine';
