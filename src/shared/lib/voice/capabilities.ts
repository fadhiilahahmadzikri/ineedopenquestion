import type { VoicePlatform } from '@/shared/config';
import { pickRecorderMime } from './mime';

export interface VoiceCapabilities {
  secureContext: boolean;
  getUserMedia: boolean;
  mediaRecorder: boolean;
  speechRecognition: boolean;
  inAppBrowser: boolean;
  platform: VoicePlatform;
  recorderMime: string | null;
}

const IN_APP_UA =
  /(FBAN|FBAV|Instagram|Line\/|TikTok|musical_ly|BytedanceWebview|Snapchat|MicroMessenger|; wv\))/i;

export function detectCapabilities(): VoiceCapabilities {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    return {
      secureContext: false,
      getUserMedia: false,
      mediaRecorder: false,
      speechRecognition: false,
      inAppBrowser: false,
      platform: 'desktop',
      recorderMime: null,
    };
  }

  const ua = navigator.userAgent;
  const ios =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  return {
    secureContext: window.isSecureContext,
    getUserMedia: Boolean(navigator.mediaDevices?.getUserMedia),
    mediaRecorder: typeof MediaRecorder !== 'undefined',
    speechRecognition:
      'SpeechRecognition' in window || 'webkitSpeechRecognition' in window,
    inAppBrowser: IN_APP_UA.test(ua),
    platform: ios ? 'ios' : /Android/i.test(ua) ? 'android' : 'desktop',
    recorderMime: pickRecorderMime(),
  };
}
