import { AUDIO_VOICED_RMS_THRESHOLD, LIVE_STT_CONFIG, MIME_TYPES } from '@/shared/config';

export type LiveChunkTranscribeFn = (
  wavBlob: Blob,
  signal: AbortSignal,
) => Promise<{ transcript: string }>;

export interface PcmLiveTranscriberOptions {
  transcribe: LiveChunkTranscribeFn;
  onCaption: (text: string) => void;
  onError?: (error: unknown) => void;
}

function floatToInt16(sample: number): number {
  const clamped = Math.max(-1, Math.min(1, sample));
  return clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
}

/** Downsamples mono Float32 audio into 16kHz signed 16-bit linear PCM using box averaging. */
export function downsampleToInt16Pcm(
  input: Float32Array,
  inputSampleRate: number,
  targetSampleRate: number = LIVE_STT_CONFIG.SAMPLE_RATE,
): Int16Array {
  if (input.length === 0) return new Int16Array(0);
  if (inputSampleRate <= targetSampleRate) {
    const direct = new Int16Array(input.length);
    for (let i = 0; i < input.length; i++) {
      direct[i] = floatToInt16(input[i] ?? 0);
    }
    return direct;
  }

  const ratio = inputSampleRate / targetSampleRate;
  const outLength = Math.floor(input.length / ratio);
  const out = new Int16Array(outLength);

  for (let i = 0; i < outLength; i++) {
    const start = Math.floor(i * ratio);
    const end = Math.min(input.length, Math.floor((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let k = start; k < end; k++) {
      sum += input[k] ?? 0;
      count += 1;
    }
    out[i] = floatToInt16(count > 0 ? sum / count : 0);
  }
  return out;
}

/** Wraps 16kHz mono linear16 PCM chunks in a 44-byte RIFF/WAVE container for zero-ffmpeg server STT. */
export function encodePcm16kWav(
  chunks: readonly Int16Array[],
  sampleRate: number = LIVE_STT_CONFIG.SAMPLE_RATE,
): Blob {
  let totalSamples = 0;
  for (const chunk of chunks) {
    totalSamples += chunk.length;
  }

  const bytesPerSample = LIVE_STT_CONFIG.BIT_DEPTH / 8;
  const dataBytes = totalSamples * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  const writeAscii = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true); // PCM fmt chunk size
  view.setUint16(20, 1, true); // Linear PCM
  view.setUint16(22, LIVE_STT_CONFIG.CHANNELS, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * LIVE_STT_CONFIG.CHANNELS * bytesPerSample, true);
  view.setUint16(32, LIVE_STT_CONFIG.CHANNELS * bytesPerSample, true);
  view.setUint16(34, LIVE_STT_CONFIG.BIT_DEPTH, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);

  let byteOffset = 44;
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.length; i++) {
      view.setInt16(byteOffset, chunk[i] ?? 0, true);
      byteOffset += 2;
    }
  }

  return new Blob([buffer], { type: MIME_TYPES.AUDIO_WAV });
}

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

export class PcmLiveTranscriber {
  private utteranceId = 0;
  private committedSegments = new Map<number, string>();
  private latestPreviewByUtterance = new Map<number, { seq: number; text: string }>();
  private nextPreviewSeq = 0;
  private currentChunks: Int16Array[] = [];
  private currentSamples = 0;
  private voicedMs = 0;
  private silenceMs = 0;
  private lastPreviewStartedAt = 0;
  private inFlightPreviews = 0;
  private previewControllers = new Set<AbortController>();
  private commitController: AbortController | null = new AbortController();
  private commitChain: Promise<void> = Promise.resolve();
  private stopped = false;
  private failed = false;

  constructor(private readonly options: PcmLiveTranscriberOptions) {}

  pushSamples(samples: Float32Array, sampleRate: number, rms: number, now: number = Date.now()): void {
    if (this.stopped || this.failed || samples.length === 0) return;

    const pcm = downsampleToInt16Pcm(samples, sampleRate, LIVE_STT_CONFIG.SAMPLE_RATE);
    if (pcm.length === 0) return;

    this.currentChunks.push(pcm);
    this.currentSamples += pcm.length;

    const dtMs = (pcm.length / LIVE_STT_CONFIG.SAMPLE_RATE) * 1000;
    if (rms >= AUDIO_VOICED_RMS_THRESHOLD) {
      this.voicedMs += dtMs;
      this.silenceMs = 0;
    } else if (this.voicedMs > 0) {
      this.silenceMs += dtMs;
    }

    const segmentMs = (this.currentSamples / LIVE_STT_CONFIG.SAMPLE_RATE) * 1000;
    const hitSpeechPause =
      this.voicedMs >= LIVE_STT_CONFIG.MIN_VOICED_MS &&
      this.silenceMs >= LIVE_STT_CONFIG.PAUSE_COMMIT_MS;
    const hitMaxSegment = segmentMs >= LIVE_STT_CONFIG.MAX_SEGMENT_MS;

    if (hitSpeechPause || hitMaxSegment) {
      if (this.voicedMs >= LIVE_STT_CONFIG.MIN_VOICED_MS) {
        this.commitCurrentSegment();
      } else {
        this.clearCurrentBuffer();
      }
      return;
    }

    if (
      rms >= AUDIO_VOICED_RMS_THRESHOLD &&
      this.voicedMs >= LIVE_STT_CONFIG.MIN_VOICED_MS &&
      this.inFlightPreviews < LIVE_STT_CONFIG.MAX_IN_FLIGHT_PREVIEWS &&
      now - this.lastPreviewStartedAt >= LIVE_STT_CONFIG.PREVIEW_INTERVAL_MS
    ) {
      this.triggerPreview(now);
    }
  }

  async flush(): Promise<{ transcript: string; failed: boolean }> {
    this.stopped = true;

    const hasTailAudio =
      this.currentChunks.length > 0 &&
      (this.voicedMs >= LIVE_STT_CONFIG.FLUSH_TAIL_MIN_VOICED_MS ||
        this.currentSamples >= LIVE_STT_CONFIG.FLUSH_TAIL_MIN_SAMPLES);

    if (!this.failed && hasTailAudio) {
      this.commitCurrentSegment();
    } else {
      this.clearCurrentBuffer();
    }

    await this.commitChain;
    this.abortAllPreviews();
    return { transcript: this.getCombinedText(), failed: this.failed };
  }

  cancel(): void {
    this.stopped = true;
    this.abortAllPreviews();
    this.commitController?.abort();
    this.commitController = null;
    this.clearCurrentBuffer();
  }

  private getCombinedText(): string {
    const parts: string[] = [];
    for (let id = 0; id <= this.utteranceId; id++) {
      const committed = this.committedSegments.get(id);
      if (committed !== undefined) {
        if (committed) parts.push(committed);
        continue;
      }
      const preview = this.latestPreviewByUtterance.get(id)?.text;
      if (preview) parts.push(preview);
    }
    return parts.join(' ').trim();
  }

  private emitCaption(): void {
    const text = this.getCombinedText();
    if (text) {
      this.options.onCaption(text);
    }
  }

  private clearCurrentBuffer(): void {
    this.currentChunks = [];
    this.currentSamples = 0;
    this.voicedMs = 0;
    this.silenceMs = 0;
  }

  private abortAllPreviews(): void {
    for (const controller of this.previewControllers) {
      controller.abort();
    }
    this.previewControllers.clear();
    this.inFlightPreviews = 0;
  }

  private handleError(error: unknown): void {
    if (isAbortError(error) || this.failed) return;
    this.failed = true;
    this.abortAllPreviews();
    this.clearCurrentBuffer();
    this.options.onError?.(error);
  }

  private triggerPreview(now: number): void {
    this.lastPreviewStartedAt = now;
    this.inFlightPreviews += 1;
    const targetUtteranceId = this.utteranceId;
    const seq = this.nextPreviewSeq++;
    const snapshot = [...this.currentChunks];
    const controller = new AbortController();
    this.previewControllers.add(controller);

    void this.options
      .transcribe(encodePcm16kWav(snapshot), controller.signal)
      .then((res) => {
        if (controller.signal.aborted || this.stopped || this.failed) return;
        if (this.committedSegments.has(targetUtteranceId)) return;
        const prev = this.latestPreviewByUtterance.get(targetUtteranceId);
        if (prev && seq <= prev.seq) return;
        const trimmed = res.transcript.trim();
        if (trimmed.length > 0) {
          this.latestPreviewByUtterance.set(targetUtteranceId, { seq, text: trimmed });
          this.emitCaption();
        }
      })
      .catch((error) => {
        if (!controller.signal.aborted) {
          this.handleError(error);
        }
      })
      .finally(() => {
        if (this.previewControllers.delete(controller)) {
          this.inFlightPreviews = Math.max(0, this.inFlightPreviews - 1);
        }
      });
  }

  private commitCurrentSegment(): void {
    const chunks = this.currentChunks;
    const targetUtteranceId = this.utteranceId;
    this.utteranceId += 1;
    this.clearCurrentBuffer();
    if (chunks.length === 0 || !this.commitController) return;

    const signal = this.commitController.signal;
    const wavBlob = encodePcm16kWav(chunks);

    this.commitChain = this.commitChain.then(async () => {
      if (this.failed || signal.aborted) return;
      try {
        const res = await this.options.transcribe(wavBlob, signal);
        if (signal.aborted || this.failed) return;
        const trimmed = res.transcript.trim();
        this.committedSegments.set(targetUtteranceId, trimmed);
        this.latestPreviewByUtterance.delete(targetUtteranceId);
        this.emitCaption();
      } catch (error) {
        this.handleError(error);
      }
    });
  }
}
