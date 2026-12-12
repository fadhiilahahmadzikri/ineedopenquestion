import { AUDIO_RECORDER_BITRATE, AUDIO_TIMESLICE_MS } from '@/shared/config';
import { pickRecorderMime } from './mime';

export interface RecorderOutput {
  blob: Blob | null;
  mime: string;
}

export class AudioRecorderAdapter {
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private actualMime = 'audio/webm';

  start(stream: MediaStream): boolean {
    if (typeof MediaRecorder === 'undefined') return false;
    const preferredMime = pickRecorderMime();
    try {
      this.recorder = new MediaRecorder(stream, {
        mimeType: preferredMime || undefined,
        audioBitsPerSecond: AUDIO_RECORDER_BITRATE,
      });
    } catch {
      this.recorder = new MediaRecorder(stream);
    }

    this.chunks = [];
    this.actualMime = this.recorder.mimeType || preferredMime || 'audio/webm';
    this.recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };
    this.recorder.start(AUDIO_TIMESLICE_MS);
    return true;
  }

  stop(): Promise<RecorderOutput> {
    const rec = this.recorder;
    if (!rec) {
      return Promise.resolve({ blob: null, mime: this.actualMime });
    }
    if (rec.state === 'inactive') {
      const mime = rec.mimeType || this.actualMime;
      const blob = this.chunks.length > 0 ? new Blob(this.chunks, { type: mime }) : null;
      return Promise.resolve({ blob, mime });
    }

    return new Promise((resolve) => {
      rec.onstop = () => {
        const mime = rec.mimeType || this.actualMime;
        const blob = this.chunks.length > 0 ? new Blob(this.chunks, { type: mime }) : null;
        this.recorder = null;
        resolve({ blob, mime });
      };
      try {
        rec.stop();
      } catch {
        const mime = rec.mimeType || this.actualMime;
        const blob = this.chunks.length > 0 ? new Blob(this.chunks, { type: mime }) : null;
        this.recorder = null;
        resolve({ blob, mime });
      }
    });
  }

  pause(): boolean {
    const rec = this.recorder;
    if (!rec || rec.state !== 'recording') return false;
    try {
      rec.pause();
      return true;
    } catch {
      return false;
    }
  }

  resume(): boolean {
    const rec = this.recorder;
    if (!rec || rec.state !== 'paused') return false;
    try {
      rec.resume();
      return true;
    } catch {
      return false;
    }
  }

  isPaused(): boolean {
    return this.recorder?.state === 'paused';
  }

  cancel(): void {
    const rec = this.recorder;
    this.recorder = null;
    this.chunks = [];
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {}
    }
  }
}
