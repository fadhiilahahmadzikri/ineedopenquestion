import type { QuestionAudioCaptureSourceMode } from '@/shared/config';
import { queryMicPermission, requestMic, type MicFailure, type MicPermission } from './permission';

export type CaptureAcquireFailure = MicFailure | 'no-tab-audio' | 'cancelled';

export type CaptureAcquireResult =
  | { ok: true; stream: MediaStream; engineId: QuestionAudioCaptureSourceMode }
  | { ok: false; reason: CaptureAcquireFailure };

export interface AudioCaptureSourceEngine {
  readonly engineId: QuestionAudioCaptureSourceMode;
  isSupported(): boolean;
  queryPermission(): Promise<MicPermission>;
  acquireSessionStream(): Promise<CaptureAcquireResult>;
  createTakeStream(rootStream: MediaStream): MediaStream | null;
}

interface PreferCurrentTabDisplayConstraints extends DisplayMediaStreamOptions {
  preferCurrentTab?: boolean;
  selfBrowserSurface?: 'include' | 'exclude';
  surfaceSwitching?: 'include' | 'exclude';
  systemAudio?: 'include' | 'exclude';
}

function stopStreamTracks(stream: MediaStream): void {
  for (const track of stream.getTracks()) {
    try {
      track.stop();
    } catch {
      // Track may already be ended by browser UI.
    }
  }
}

function cloneFirstLiveAudioStream(rootStream: MediaStream): MediaStream | null {
  const liveAudio = rootStream
    .getAudioTracks()
    .find((track) => track.readyState === 'live');
  if (!liveAudio) return null;

  try {
    return new MediaStream([liveAudio.clone()]);
  } catch {
    return new MediaStream([liveAudio]);
  }
}

/**
 * In-app active tab capture engine using DisplayMedia `preferCurrentTab: true`.
 * Retains the root audio track across builder questions while cloning isolated tracks per take,
 * eliminating repeated browser sharing prompts in the same session.
 */
export class TabAudioCaptureEngine implements AudioCaptureSourceEngine {
  readonly engineId = 'tab' as const;

  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      window.isSecureContext &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getDisplayMedia)
    );
  }

  async queryPermission(): Promise<MicPermission> {
    if (!this.isSupported()) return 'unsupported';
    return 'prompt';
  }

  async acquireSessionStream(): Promise<CaptureAcquireResult> {
    if (!this.isSupported()) {
      return { ok: false, reason: 'unsupported' };
    }

    const constraints: PreferCurrentTabDisplayConstraints = {
      video: true,
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
        suppressLocalAudioPlayback: false,
      } as MediaTrackConstraints,
      preferCurrentTab: true,
      selfBrowserSurface: 'include',
      surfaceSwitching: 'exclude',
      systemAudio: 'include',
    };

    try {
      const rawStream = await navigator.mediaDevices.getDisplayMedia(constraints);
      const audioTracks = rawStream.getAudioTracks();
      if (audioTracks.length === 0) {
        stopStreamTracks(rawStream);
        return { ok: false, reason: 'no-tab-audio' };
      }

      // Mute unused video frames instead of stopping the sole video track so Chromium preserves the active audio session.
      for (const videoTrack of rawStream.getVideoTracks()) {
        videoTrack.enabled = false;
      }

      return { ok: true, stream: rawStream, engineId: this.engineId };
    } catch (error) {
      const name = error instanceof DOMException ? error.name : '';
      if (name === 'AbortError' || name === 'NotAllowedError') {
        return { ok: false, reason: 'cancelled' };
      }
      if (name === 'NotReadableError') {
        return { ok: false, reason: 'busy' };
      }
      return { ok: false, reason: 'unsupported' };
    }
  }

  createTakeStream(rootStream: MediaStream): MediaStream | null {
    return cloneFirstLiveAudioStream(rootStream);
  }
}

/** Direct microphone capture engine reusing verified permission helpers for human narration takes. */
export class MicrophoneCaptureEngine implements AudioCaptureSourceEngine {
  readonly engineId = 'mic' as const;

  isSupported(): boolean {
    return (
      typeof window !== 'undefined' &&
      window.isSecureContext &&
      typeof navigator !== 'undefined' &&
      Boolean(navigator.mediaDevices?.getUserMedia)
    );
  }

  async queryPermission(): Promise<MicPermission> {
    return queryMicPermission();
  }

  async acquireSessionStream(): Promise<CaptureAcquireResult> {
    if (!this.isSupported()) {
      return { ok: false, reason: 'unsupported' };
    }
    const res = await requestMic();
    if (!res.ok) {
      return { ok: false, reason: res.reason };
    }
    return { ok: true, stream: res.stream, engineId: this.engineId };
  }

  createTakeStream(rootStream: MediaStream): MediaStream | null {
    return cloneFirstLiveAudioStream(rootStream);
  }
}

const CAPTURE_ENGINES: Record<QuestionAudioCaptureSourceMode, AudioCaptureSourceEngine> = {
  tab: new TabAudioCaptureEngine(),
  mic: new MicrophoneCaptureEngine(),
};

/** Resolves an agnostic AudioCaptureSourceEngine (`tab` or `mic`). */
export function getAudioCaptureEngine(
  mode: QuestionAudioCaptureSourceMode,
): AudioCaptureSourceEngine {
  return CAPTURE_ENGINES[mode];
}

/** Releases all tracks of a session capture root stream safely. */
export function releaseCaptureStream(stream: MediaStream | null | undefined): void {
  if (!stream) return;
  stopStreamTracks(stream);
}
