import type { SpeechErrorCode } from './web-speech-engine';

export type CaptureStrategy = 'concurrent' | 'audio_only';

export type DegradeReason =
  | 'no_recognition_results'
  | 'audio-capture'
  | 'service-not-allowed'
  | 'network'
  | 'language-not-supported'
  | 'unsupported';

export function mapSpeechErrorToDegradeReason(code: SpeechErrorCode): DegradeReason | null {
  switch (code) {
    case 'audio-capture':
    case 'service-not-allowed':
    case 'network':
    case 'language-not-supported':
      return code;
    default:
      return null;
  }
}
