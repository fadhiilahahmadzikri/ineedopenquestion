export type MicPermission =
  | 'unknown'
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unsupported'
  | 'insecure';

export type MicFailure = 'denied' | 'no-device' | 'busy' | 'unsupported';

export type BrowserHintTarget = 'chromeAndroid' | 'samsungInternet' | 'safariIos' | 'other';

export function detectBrowserHintTarget(): BrowserHintTarget {
  if (typeof navigator === 'undefined') return 'other';
  const ua = navigator.userAgent;
  if (/SamsungBrowser/i.test(ua)) return 'samsungInternet';
  if (/iPad|iPhone|iPod/.test(ua) && /Safari/i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua)) {
    return 'safariIos';
  }
  if (/Android/i.test(ua) && /Chrome/i.test(ua)) return 'chromeAndroid';
  return 'other';
}

export async function queryMicPermission(): Promise<MicPermission> {
  if (typeof window === 'undefined') return 'unsupported';
  if (!window.isSecureContext) return 'insecure';
  if (!navigator.mediaDevices?.getUserMedia) return 'unsupported';
  try {
    const status = await navigator.permissions.query({
      name: 'microphone' as PermissionName,
    });
    if (status.state === 'granted' || status.state === 'denied' || status.state === 'prompt') {
      return status.state;
    }
    return 'unknown';
  } catch {
    return 'unknown';
  }
}

export async function requestMic(): Promise<
  { ok: true; stream: MediaStream } | { ok: false; reason: MicFailure }
> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return { ok: false, reason: 'unsupported' };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
    });
    return { ok: true, stream };
  } catch (error) {
    const name = error instanceof DOMException ? error.name : '';
    switch (name) {
      case 'NotAllowedError':
      case 'SecurityError':
        return { ok: false, reason: 'denied' };
      case 'NotFoundError':
      case 'OverconstrainedError':
        return { ok: false, reason: 'no-device' };
      case 'NotReadableError':
      case 'AbortError':
        return { ok: false, reason: 'busy' };
      default:
        return { ok: false, reason: 'unsupported' };
    }
  }
}
