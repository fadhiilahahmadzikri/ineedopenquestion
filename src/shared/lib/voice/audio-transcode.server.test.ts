import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { FfmpegAudioTranscodeService } from './audio-transcode.server';
import { detectAudioMimeFromBytes } from './mime';
import { encodePcmChannelsToWav } from './wav-encoder';

describe('FfmpegAudioTranscodeService multi-format preprocessing', () => {
  it('converts and trims WAV audio into valid MP3, WAV, WebM, M4A, OGG, and FLAC outputs', async () => {
    const sampleRate = 16_000;
    const tone = new Float32Array(sampleRate * 2);
    for (let i = 0; i < tone.length; i++) {
      tone[i] = 0.25 * Math.sin((2 * Math.PI * 520 * i) / sampleRate);
    }
    const wavBlob = encodePcmChannelsToWav([tone], sampleRate);
    const wavBytes = new Uint8Array(await wavBlob.arrayBuffer());

    const service = new FfmpegAudioTranscodeService();

    const expectedMimes = {
      mp3: 'audio/mpeg',
      wav: 'audio/wav',
      webm: 'audio/webm',
      m4a: 'audio/mp4',
      ogg: 'audio/ogg',
      flac: 'audio/flac',
    } as const;

    for (const [format, expectedMime] of Object.entries(expectedMimes)) {
      const res = await service.preprocess({
        bytes: wavBytes,
        targetFormat: format as keyof typeof expectedMimes,
        trimStartMs: 250,
        trimEndMs: 1_250,
        normalizeLoudness: false,
        bitrateKbps: 192,
        channelCount: 1,
      });

      expect(res.ok).toBe(true);
      if (res.ok) {
        expect(res.value.mimeType).toBe(expectedMime);
        expect(detectAudioMimeFromBytes(res.value.bytes)).toBe(expectedMime);
        expect(res.value.bytes.byteLength).toBeGreaterThan(256);
      }
    }
  }, 20_000);

  it('rejects non-audio payloads with BAD_MIME 415', async () => {
    const service = new FfmpegAudioTranscodeService();
    const res = await service.preprocess({
      bytes: new TextEncoder().encode('<html>not-audio</html>'),
      targetFormat: 'mp3',
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.status).toBe(415);
      expect(res.error.code).toBe('bad_mime');
    }
  });
});
