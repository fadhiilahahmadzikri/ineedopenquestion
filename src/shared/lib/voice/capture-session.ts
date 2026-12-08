import {
  AUDIO_DEFAULT_MAX_SECONDS,
  AUDIO_SILENCE_HINT_MS,
  AUDIO_VOICED_RMS_THRESHOLD,
  AUDIO_WATCHDOG_VOICED_MS,
  getClientEnv,
  resolveDefaultCaptureStrategy,
} from '@/shared/config';
import { detectCapabilities } from './capabilities';
import { createSpeechEngine, isSpeechEngineAvailable } from './engine-registry';
import { mapSpeechErrorToDegradeReason, type CaptureStrategy, type DegradeReason } from './errors';
import { LevelMeter } from './level-meter';
import { PcmLiveTranscriber, type LiveChunkTranscribeFn } from './pcm-live-transcriber';
import { requestMic, type MicFailure } from './permission';
import { AudioRecorderAdapter } from './recorder';
import type { SpeechEngine } from './web-speech-engine';

export interface CaptureResult {
  audio: Blob | null;
  mime: string;
  durationMs: number;
  browserTranscript: string | null;
  transcriptSource: 'web_speech' | 'server_stt' | 'none';
  confidence: number | null;
  strategy: CaptureStrategy;
  degraded: DegradeReason | null;
  timedOut: boolean;
}

export interface CaptureSessionCallbacks {
  onLevels?: (bars: number[]) => void;
  onCaption?: (text: string) => void;
  onElapsed?: (elapsedMs: number) => void;
  onSilenceHint?: () => void;
  onDegrade?: (reason: DegradeReason) => void;
  onAutoStop?: (result: CaptureResult) => void;
  transcribeLiveChunk?: LiveChunkTranscribeFn;
}

export class VoiceCaptureSession {
  private stream: MediaStream | null = null;
  private recorder = new AudioRecorderAdapter();
  private levelMeter = new LevelMeter();
  private speech: SpeechEngine | null = null;
  private liveTranscriber: PcmLiveTranscriber | null = null;
  private strategy: CaptureStrategy = 'audio_only';
  private degraded: DegradeReason | null = null;
  private startedAt = 0;
  private lastSampleAt = 0;
  private voicedMs = 0;
  private silenceMs = 0;
  private silenceHintSent = false;
  private resultCount = 0;
  private latestCaption = '';
  private stoppedPromise: Promise<CaptureResult> | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;
  private maxTimer: ReturnType<typeof setTimeout> | null = null;
  private wakeLock: WakeLockSentinel | null = null;
  private visibilityHandler: (() => void) | null = null;
  private active = false;

  constructor(
    private readonly locale: string,
    private readonly maxAnswerSeconds: number = AUDIO_DEFAULT_MAX_SECONDS,
    private readonly callbacks: CaptureSessionCallbacks = {},
    private readonly overrideStream?: MediaStream,
  ) {}

  async start(): Promise<{ ok: true; strategy: CaptureStrategy } | { ok: false; reason: MicFailure }> {
    const caps = detectCapabilities();
    let stream = this.overrideStream ?? null;
    if (!stream) {
      const micResult = await requestMic();
      if (!micResult.ok) return micResult;
      stream = micResult.stream;
    }

    this.stream = stream;
    this.startedAt = Date.now();
    this.lastSampleAt = this.startedAt;
    this.active = true;

    const isE2E = getClientEnv().NEXT_PUBLIC_E2E === '1';
    const hasLiveServerStt = !isE2E && Boolean(this.callbacks.transcribeLiveChunk);
    const speechSupported = isSpeechEngineAvailable();

    if (hasLiveServerStt) {
      this.strategy = 'concurrent';
      this.degraded = null;
      this.liveTranscriber = new PcmLiveTranscriber({
        transcribe: this.callbacks.transcribeLiveChunk!,
        onCaption: (text) => {
          this.latestCaption = text;
          this.callbacks.onCaption?.(text);
        },
        onError: () => {
          this.degrade('network');
        },
      });
    } else {
      this.strategy = resolveDefaultCaptureStrategy(
        caps.platform,
        speechSupported,
        isE2E ? 'concurrent' : null,
      );
      if (!speechSupported) {
        this.degraded = 'unsupported';
      }
    }

    this.recorder.start(stream);

    this.levelMeter.start(
      stream,
      ({ rms, bars }) => {
        const now = Date.now();
        const dt = Math.max(0, now - this.lastSampleAt);
        this.lastSampleAt = now;

        if (rms >= AUDIO_VOICED_RMS_THRESHOLD) {
          this.voicedMs += dt;
          this.silenceMs = 0;
        } else {
          this.silenceMs += dt;
          if (!this.silenceHintSent && this.silenceMs >= AUDIO_SILENCE_HINT_MS) {
            this.silenceHintSent = true;
            this.callbacks.onSilenceHint?.();
          }
        }

        if (
          this.strategy === 'concurrent' &&
          this.speech &&
          this.voicedMs >= AUDIO_WATCHDOG_VOICED_MS &&
          this.resultCount === 0
        ) {
          this.degrade('no_recognition_results');
        }

        this.callbacks.onLevels?.(bars);
      },
      hasLiveServerStt
        ? (samples, sampleRate, rms) => {
            this.liveTranscriber?.pushSamples(samples, sampleRate, rms);
          }
        : undefined,
    );

    if (!hasLiveServerStt && this.strategy === 'concurrent' && speechSupported) {
      this.speech = createSpeechEngine(this.locale, (ev) => {
        if (ev.type === 'caption') {
          this.resultCount = ev.resultCount;
          this.latestCaption = ev.text;
          this.callbacks.onCaption?.(ev.text);
        } else if (ev.type === 'error' && ev.fatal) {
          const reason = mapSpeechErrorToDegradeReason(ev.code);
          if (reason) this.degrade(reason);
        }
      });
      this.speech.start();
    }

    this.tickTimer = setInterval(() => {
      if (this.active) {
        this.callbacks.onElapsed?.(Date.now() - this.startedAt);
      }
    }, 250);

    this.maxTimer = setTimeout(() => {
      void this.stop(true).then((res) => this.callbacks.onAutoStop?.(res));
    }, this.maxAnswerSeconds * 1000);

    if (typeof document !== 'undefined') {
      this.visibilityHandler = () => {
        if (document.visibilityState === 'hidden' && this.active) {
          void this.stop(false).then((res) => this.callbacks.onAutoStop?.(res));
        }
      };
      document.addEventListener('visibilitychange', this.visibilityHandler);
    }

    if (typeof navigator !== 'undefined' && 'wakeLock' in navigator) {
      try {
        this.wakeLock = await navigator.wakeLock.request('screen');
      } catch {
        this.wakeLock = null;
      }
    }

    return { ok: true, strategy: this.strategy };
  }

  private degrade(reason: DegradeReason): void {
    if (this.strategy === 'audio_only' && this.degraded) return;
    this.strategy = 'audio_only';
    this.degraded = reason;
    const engine = this.speech;
    this.speech = null;
    if (engine) {
      void engine.stop();
    }
    if (this.liveTranscriber) {
      this.liveTranscriber.cancel();
      this.liveTranscriber = null;
      this.latestCaption = '';
    }
    this.callbacks.onDegrade?.(reason);
  }

  stop(timedOut = false): Promise<CaptureResult> {
    if (this.stoppedPromise) return this.stoppedPromise;

    this.stoppedPromise = (async () => {
      this.active = false;
      this.clearTimersAndListeners();

      const durationMs = Math.max(0, Date.now() - this.startedAt);
      const [recOut, speechOut] = await Promise.all([
        this.recorder.stop(),
        this.speech ? this.speech.stop() : Promise.resolve(null),
      ]);

      await this.levelMeter.stop();
      const liveOut = this.liveTranscriber ? await this.liveTranscriber.flush() : null;
      this.stopAllTracks();
      await this.releaseWakeLock();

      let transcript: string | null = null;
      let transcriptSource: CaptureResult['transcriptSource'] = 'none';
      let confidence: number | null = null;

      if (liveOut) {
        const liveText = !liveOut.failed ? liveOut.transcript.trim() : '';
        if (liveText.length > 0) {
          transcript = liveText;
          transcriptSource = 'server_stt';
        }
      } else {
        const speechText = (speechOut?.transcript || this.latestCaption || '').trim();
        if (speechText.length > 0) {
          transcript = speechText;
          transcriptSource = 'web_speech';
          confidence = speechOut?.confidence ?? null;
        }
      }

      return {
        audio: recOut.blob,
        mime: recOut.mime,
        durationMs,
        browserTranscript: transcript,
        transcriptSource,
        confidence,
        strategy: this.strategy,
        degraded: this.degraded,
        timedOut,
      };
    })();

    return this.stoppedPromise;
  }

  cancel(): void {
    this.active = false;
    this.clearTimersAndListeners();
    this.recorder.cancel();
    if (this.speech) {
      void this.speech.stop();
      this.speech = null;
    }
    if (this.liveTranscriber) {
      this.liveTranscriber.cancel();
      this.liveTranscriber = null;
    }
    void this.levelMeter.stop();
    this.stopAllTracks();
    void this.releaseWakeLock();
  }

  private clearTimersAndListeners(): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.maxTimer) {
      clearTimeout(this.maxTimer);
      this.maxTimer = null;
    }
    if (this.visibilityHandler && typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
      this.visibilityHandler = null;
    }
  }

  private stopAllTracks(): void {
    if (!this.stream) return;
    for (const track of this.stream.getTracks()) {
      try {
        track.stop();
      } catch {}
    }
    this.stream = null;
  }

  private async releaseWakeLock(): Promise<void> {
    if (!this.wakeLock) return;
    try {
      await this.wakeLock.release();
    } catch {}
    this.wakeLock = null;
  }
}
