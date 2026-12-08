import { describe, expect, it, vi } from 'vitest';
import { LIVE_STT_CONFIG } from '@/shared/config';
import { transcodeToLinear16Pcm } from '@/shared/lib/stt/providers/pcm-transcoder';
import {
  downsampleToInt16Pcm,
  encodePcm16kWav,
  PcmLiveTranscriber,
} from './pcm-live-transcriber';

vi.mock('server-only', () => ({}));

describe('pcm-live-transcriber', () => {
  it('downsamples 48kHz audio to 16kHz Int16 and creates WAV accepted by zero-ffmpeg transcoder', async () => {
    const input = new Float32Array(4800).fill(0.25); // 100ms at 48kHz
    const pcm = downsampleToInt16Pcm(input, 48_000, LIVE_STT_CONFIG.SAMPLE_RATE);

    expect(pcm).toHaveLength(1600); // 100ms at 16kHz
    expect(pcm[0]).toBeGreaterThan(8000);

    const wavBlob = encodePcm16kWav([pcm]);
    expect(wavBlob.type).toBe('audio/wav');
    expect(wavBlob.size).toBe(44 + 1600 * 2);

    // Proves pcm-transcoder fast path extracts raw PCM directly without invoking ffmpeg
    const extracted = await transcodeToLinear16Pcm(await wavBlob.arrayBuffer(), 'audio/wav');
    expect(extracted.byteLength).toBe(1600 * 2);
  });

  it('streams interim previews and commits utterances on speech pauses in FIFO order', async () => {
    const captions: string[] = [];
    const requests: Array<{ isAborted: () => boolean }> = [];
    let callCount = 0;

    const transcribe = vi.fn((_blob: Blob, signal: AbortSignal) => {
      callCount += 1;
      const idx = callCount;
      requests.push({ isAborted: () => signal.aborted });
      return Promise.resolve({
        transcript:
          idx === 1
            ? 'Halo nama'
            : idx === 2
              ? 'Halo nama saya Budi'
              : idx === 3
                ? 'terima'
                : 'terima kasih',
      });
    });

    const streamer = new PcmLiveTranscriber({
      transcribe,
      onCaption: (text) => captions.push(text),
    });

    // Feed 300ms of quiet raw-mic speech (3 x 100ms frames, rms=0.008 >= 0.005)
    const quietVoicedFrame = new Float32Array(1600).fill(0.01);
    for (let i = 0; i < 3; i++) {
      streamer.pushSamples(quietVoicedFrame, 16_000, 0.008, 1000 + i * 100);
    }
    // At t=1200, voicedMs=300 >= MIN_VOICED_MS(250), preview triggers
    await vi.waitFor(() => {
      expect(captions).toContain('Halo nama');
    });

    // Feed 800ms silence pause (>= PAUSE_COMMIT_MS 700) -> commits first utterance without aborting preview
    const silentFrame = new Float32Array(1600).fill(0);
    for (let i = 0; i < 8; i++) {
      streamer.pushSamples(silentFrame, 16_000, 0.001, 2000 + i * 100);
    }

    await vi.waitFor(() => {
      expect(captions).toContain('Halo nama saya Budi');
    });

    // Speak second utterance (300ms voiced) and flush on Finish
    for (let i = 0; i < 3; i++) {
      streamer.pushSamples(quietVoicedFrame, 16_000, 0.008, 3000 + i * 100);
    }

    const result = await streamer.flush();
    expect(result.failed).toBe(false);
    expect(result.transcript).toBe('Halo nama saya Budi terima kasih');
    expect(captions[captions.length - 1]).toBe('Halo nama saya Budi terima kasih');
    expect(requests.every((r) => !r.isAborted())).toBe(true);
  });

  it('ignores out-of-order stale preview responses and keeps pause captions visible during commit', async () => {
    const captions: string[] = [];
    let resolveFirst!: (val: { transcript: string }) => void;
    let resolveSecond!: (val: { transcript: string }) => void;
    let resolveCommit!: (val: { transcript: string }) => void;
    let call = 0;

    const transcribe = vi.fn(() => {
      call += 1;
      if (call === 1) {
        return new Promise<{ transcript: string }>((r) => {
          resolveFirst = r;
        });
      }
      if (call === 2) {
        return new Promise<{ transcript: string }>((r) => {
          resolveSecond = r;
        });
      }
      return new Promise<{ transcript: string }>((r) => {
        resolveCommit = r;
      });
    });

    const streamer = new PcmLiveTranscriber({
      transcribe,
      onCaption: (text) => captions.push(text),
    });

    const frame = new Float32Array(1600).fill(0.01);
    // 300ms voiced -> fires preview #1
    for (let i = 0; i < 3; i++) {
      streamer.pushSamples(frame, 16_000, 0.008, 1000 + i * 100);
    }
    // 300ms more voiced at t=2000 -> fires overlapping preview #2 while #1 is still in flight
    for (let i = 0; i < 3; i++) {
      streamer.pushSamples(frame, 16_000, 0.008, 2000 + i * 100);
    }
    // 700ms pause -> queues commit #3 without aborting preview #1/#2
    const silent = new Float32Array(1600).fill(0);
    for (let i = 0; i < 7; i++) {
      streamer.pushSamples(silent, 16_000, 0.001, 2500 + i * 100);
    }

    // Preview #2 resolves first with newer words; stale preview #1 resolving later must NOT overwrite #2
    resolveSecond({ transcript: 'Saya mau daftar' });
    await Promise.resolve();
    resolveFirst({ transcript: 'Saya' });
    await Promise.resolve();

    expect(captions).toEqual(['Saya mau daftar']);

    // Commit #3 resolves and finalizes utterance
    resolveCommit({ transcript: 'Saya mau daftar hari ini' });
    await vi.waitFor(() => {
      expect(captions).toContain('Saya mau daftar hari ini');
    });
  });
});
