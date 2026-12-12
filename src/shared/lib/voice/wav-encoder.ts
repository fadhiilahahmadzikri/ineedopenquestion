import { LIVE_STT_CONFIG, MIME_TYPES } from '@/shared/config';

/** Converts a normalized [-1, 1] IEEE-754 float sample into signed 16-bit PCM. */
export function floatToInt16Pcm(sample: number): number {
  const clamped = Math.max(-1, Math.min(1, sample));
  return clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
}

/** Writes a canonical 44-byte RIFF/WAVE linear PCM header into a DataView. */
export function writeWavHeader(
  view: DataView,
  dataBytes: number,
  sampleRate: number,
  channels: number,
  bitDepth: number = LIVE_STT_CONFIG.BIT_DEPTH,
): void {
  const bytesPerSample = bitDepth / 8;
  const writeAscii = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++) {
      view.setUint8(offset + i, value.charCodeAt(i));
    }
  };

  writeAscii(0, 'RIFF');
  view.setUint32(4, 36 + dataBytes, true);
  writeAscii(8, 'WAVE');
  writeAscii(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, bitDepth, true);
  writeAscii(36, 'data');
  view.setUint32(40, dataBytes, true);
}

/** Encodes queued signed 16-bit PCM chunks into a valid WAV Blob. */
export function encodeInt16ChunksToWav(
  chunks: readonly Int16Array[],
  sampleRate: number,
  channels: number = LIVE_STT_CONFIG.CHANNELS,
): Blob {
  let totalSamples = 0;
  for (const chunk of chunks) {
    totalSamples += chunk.length;
  }

  const bytesPerSample = LIVE_STT_CONFIG.BIT_DEPTH / 8;
  const dataBytes = totalSamples * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  writeWavHeader(view, dataBytes, sampleRate, channels, LIVE_STT_CONFIG.BIT_DEPTH);

  let byteOffset = 44;
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.length; i++) {
      view.setInt16(byteOffset, chunk[i] ?? 0, true);
      byteOffset += 2;
    }
  }

  return new Blob([buffer], { type: MIME_TYPES.AUDIO_WAV });
}

/** Encodes planar Float32 audio channels directly into an interleaved 16-bit PCM WAV Blob. */
export function encodePcmChannelsToWav(
  channels: readonly Float32Array[],
  sampleRate: number,
): Blob {
  const channelCount = Math.max(1, channels.length);
  const sampleCount = channels[0]?.length ?? 0;
  const safeRate = Math.max(8_000, Math.round(sampleRate));
  const bytesPerSample = LIVE_STT_CONFIG.BIT_DEPTH / 8;
  const dataBytes = sampleCount * channelCount * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataBytes);
  const view = new DataView(buffer);

  writeWavHeader(view, dataBytes, safeRate, channelCount, LIVE_STT_CONFIG.BIT_DEPTH);

  let byteOffset = 44;
  for (let i = 0; i < sampleCount; i++) {
    for (let ch = 0; ch < channelCount; ch++) {
      view.setInt16(byteOffset, floatToInt16Pcm(channels[ch]?.[i] ?? 0), true);
      byteOffset += 2;
    }
  }

  return new Blob([buffer], { type: MIME_TYPES.AUDIO_WAV });
}
