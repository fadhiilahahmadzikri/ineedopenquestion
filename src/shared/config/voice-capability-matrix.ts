export type VoicePlatform = 'ios' | 'android' | 'desktop';
export type CaptureStrategy = 'concurrent' | 'audio_only';

export type CapabilityMatrixKey = `${VoicePlatform}:${'speech' | 'no_speech'}`;

const DEFAULT_MATRIX: Record<CapabilityMatrixKey, CaptureStrategy> = {
  'android:speech': 'audio_only',
  'android:no_speech': 'audio_only',
  'ios:speech': 'audio_only',
  'ios:no_speech': 'audio_only',
  'desktop:speech': 'audio_only',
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
