export type VoicePlatform = 'ios' | 'android' | 'desktop';
export type CaptureStrategy = 'concurrent' | 'audio_only';

export type CapabilityMatrixKey = `${VoicePlatform}:${'speech' | 'no_speech'}`;

const DEFAULT_MATRIX: Record<CapabilityMatrixKey, CaptureStrategy> = {
  'android:speech': 'concurrent',
  'android:no_speech': 'audio_only',
  // iOS WebKit frequently contends between MediaRecorder and SpeechRecognition; Phase 0 Voice Lab can override.
  'ios:speech': 'audio_only',
  'ios:no_speech': 'audio_only',
  'desktop:speech': 'concurrent',
  'desktop:no_speech': 'audio_only',
};

export function resolveDefaultCaptureStrategy(
  platform: VoicePlatform,
  speechRecognitionSupported: boolean,
  overrideStrategy?: CaptureStrategy | null,
): CaptureStrategy {
  if (overrideStrategy) return overrideStrategy;
  const key: CapabilityMatrixKey = `${platform}:${speechRecognitionSupported ? 'speech' : 'no_speech'}`;
  return DEFAULT_MATRIX[key];
}
