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
export {
  AudioElementSpectrum,
  attachAudioElementAnalyser,
  resetSharedMediaAudioContext,
  resumeSharedMediaAudioContext,
} from './audio-element-spectrum';
export {
  computeTotalKeptDuration,
  createInitialRegionsState,
  createRegionsFromVadSegments,
  mergeOverlappingRegions,
  moveRegionEdge,
  removeRegionById,
  shiftRegionWindow,
  sortKeepRegions,
  splitRegionAtCursor,
  type AudioKeepRegion,
  type AudioRegionsState,
} from './audio-region-codec';
export {
  buildMergedRegionTimeline,
  createPcmAudioTrack,
  createWebAudioBufferFromTrack,
  excisePcmAudioRange,
  mixChannelsToMono,
  parseAudioBlobToPcm,
  slicePcmAudioSegment,
  type PcmAudioTrack,
} from './audio-trim-engine';
export { WebAudioCueSynth, type StudioCueKind } from './cue-synth';
export {
  computeShadedGapIntervals,
  createFullViewport,
  estimateAudioOutputBytes,
  normalizedXToTime,
  panViewportBySec,
  panViewportToCenterRatio,
  sampleTrackWindowEnvelope,
  timeToNormalizedX,
  zoomViewportAroundAnchor,
  type AudioViewportWindow,
  type AudioWindowPeak,
  type TimeInterval,
} from './waveform-zoom-codec';
export { detectCapabilities, type VoiceCapabilities } from './capabilities';
export {
  getAudioCaptureEngine,
  releaseCaptureStream,
  type AudioCaptureSourceEngine,
  type CaptureAcquireFailure,
  type CaptureAcquireResult,
} from './capture-engine';
export {
  VoiceCaptureSession,
  type CaptureResult,
  type CaptureSessionCallbacks,
} from './capture-session';
export {
  FluidWaveRenderer,
  computeFluidCanvasSize,
  type FluidPointerState,
  type FluidRenderOptions,
  type FluidWaveTone,
} from './fluid-wave-renderer';
export {
  FluidWaveSimulation,
  encodeWaveTextureRgba,
  type FluidFrameUniforms,
  type FluidSimulationOptions,
} from './fluid-wave-physics';
export { FluidWebglRenderer } from './fluid-webgl-renderer';
export { FLUID_SOFT_SMOKE_CONFIG, type FluidCurveMode } from './fluid-webgl-shaders';
export { isSpeechEngineAvailable } from './engine-registry';
export type { CaptureStrategy, DegradeReason } from './errors';
export {
  SPECTRUM_BAR_COUNT,
  LevelMeter,
  computeSpectrumEnergy,
  getAudioContextConstructor,
  type AudioFrameCallback,
  type LevelSample,
} from './level-meter';
export { AudioRecorderAdapter, type RecorderOutput } from './recorder';
export {
  SpectralEnergySpeechDetector,
  SileroVadSpeechDetector,
  computeSpeechBoundsFromFrameScores,
  detectSpeechTrimBoundsWithVad,
  resampleMonoPcm,
  type ResolvedVadEngineId,
  type SpeechBoundsDetectionResult,
  type SpeechBoundsDetector,
  type SpeechSegment,
} from './vad-detector';
export {
  encodeInt16ChunksToWav,
  encodePcmChannelsToWav,
  writeWavHeader,
} from './wav-encoder';
export {
  baseMime,
  canonicalizeAudioMime,
  detectAudioMimeFromBytes,
  extensionForMime,
  pickRecorderMime,
} from './mime';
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
export {
  classifyCameraError,
  hasMultipleVideoInputs,
  requestCameraStream,
  type CameraBlockedReason,
  type CameraFacingMode,
} from './camera-permission';
export { WebSpeechEngine, type SpeechEngine, type SpeechEvent } from './web-speech-engine';
