export {
  AmbientAudioSource,
  FLUID_AMBIENT_LOBES,
  ambientAudioSource,
  detectVocalFormantFromBins,
  sampleAnalyserVoiceBands,
  sampleIdleFluidBands,
  type AmbientSpectrumFrame,
  type VocalFormantSample,
  type VocalVisemeKey,
} from './ambient-audio-source';
export {
  WAVEFORM_BAR_COUNT,
  decodeAudioTrack,
  extractWaveformPeaks,
  type DecodedAudioAnalysis,
} from './audio-buffer-analyzer';
export { AudioElementSpectrum, attachAudioElementAnalyser } from './audio-element-spectrum';
export { detectCapabilities, type VoiceCapabilities } from './capabilities';
export {
  VoiceCaptureSession,
  type CaptureResult,
  type CaptureSessionCallbacks,
} from './capture-session';
export {
  FluidWaveRenderer,
  type FluidPointerState,
  type FluidRenderOptions,
} from './fluid-wave-renderer';
export {
  createFluidWaveGpuController,
  type FluidWaveGpuController,
} from './fluid-wave-gl';
export { isSpeechEngineAvailable } from './engine-registry';
export type { CaptureStrategy, DegradeReason } from './errors';
export {
  SPECTRUM_BAR_COUNT,
  computeSpectrumEnergy,
  getAudioContextConstructor,
  type AudioFrameCallback,
  type LevelSample,
} from './level-meter';
export { baseMime, extensionForMime, pickRecorderMime } from './mime';
export {
  PcmLiveTranscriber,
  downsampleToInt16Pcm,
  encodePcm16kWav,
  type LiveChunkTranscribeFn,
  type PcmLiveTranscriberOptions,
} from './pcm-live-transcriber';
export {
  detectBrowserHintTarget,
  queryMicPermission,
  requestMic,
  type BrowserHintTarget,
  type MicFailure,
  type MicPermission,
} from './permission';
export { WebSpeechEngine, type SpeechEngine, type SpeechEvent } from './web-speech-engine';
