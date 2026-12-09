export type CameraFacingMode = 'user' | 'environment';

export type CameraBlockedReason =
  | 'denied'
  | 'no_device'
  | 'busy'
  | 'insecure_or_unsupported';

export function isCameraSupported(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  return Boolean(
    window.isSecureContext &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function',
  );
}

export function classifyCameraError(error: unknown): CameraBlockedReason {
  if (!isCameraSupported()) {
    return 'insecure_or_unsupported';
  }
  const name = error instanceof DOMException ? error.name : (error as { name?: string })?.name;
  switch (name) {
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'no_device';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'busy';
    case 'NotAllowedError':
    case 'PermissionDeniedError':
    case 'SecurityError':
      return 'denied';
    default:
      return 'denied';
  }
}

export async function hasMultipleVideoInputs(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return false;
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    return devices.filter((d) => d.kind === 'videoinput').length > 1;
  } catch {
    return false;
  }
}

export async function requestCameraStream(
  facingMode: CameraFacingMode = 'user',
): Promise<MediaStream> {
  if (!isCameraSupported()) {
    throw new Error('CAMERA_UNSUPPORTED');
  }
  return navigator.mediaDevices.getUserMedia({
    video: {
      facingMode,
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
    audio: false,
  });
}
