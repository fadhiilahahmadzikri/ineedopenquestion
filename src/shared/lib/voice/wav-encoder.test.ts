import { describe, expect, it } from 'vitest';
import { detectAudioMimeFromBytes } from './mime';
import { encodeInt16ChunksToWav, encodePcmChannelsToWav } from './wav-encoder';

describe('wav-encoder', () => {
  it('writes canonical 44-byte RIFF/WAVE header and clamps IEEE float samples safely', async () => {
    const ch0 = new Float32Array([-2.5, -0.5, 0, 0.5, 2.5]);
    const ch1 = new Float32Array([0, 0.25, -0.25, 0.75, -0.75]);

    const blob = encodePcmChannelsToWav([ch0, ch1], 44_100);
    expect(blob.type).toBe('audio/wav');

    const bytes = new Uint8Array(await blob.arrayBuffer());
    expect(detectAudioMimeFromBytes(bytes)).toBe('audio/wav');
    expect(bytes.byteLength).toBe(44 + 5 * 2 * 2);

    const view = new DataView(bytes.buffer);
    expect(view.getUint32(4, true)).toBe(36 + 20);
    expect(view.getUint16(22, true)).toBe(2); // Stereo channels
    expect(view.getUint32(24, true)).toBe(44_100);
    expect(view.getInt16(44, true)).toBe(-32_768); // Clamped negative peak
    expect(view.getInt16(44 + 4 * 4, true)).toBe(32_767); // Clamped positive peak
  });

  it('produces identical binary bytes between Int16 chunk encoder and Float32 channel encoder', async () => {
    const intSamples = new Int16Array([0, 16_384, -16_384, 32_767]);
    const floatSamples = new Float32Array([
      0,
      16_384 / 32_767,
      -16_384 / 32_768,
      1,
    ]);

    const intBlob = encodeInt16ChunksToWav([intSamples], 16_000, 1);
    const floatBlob = encodePcmChannelsToWav([floatSamples], 16_000);

    expect(new Uint8Array(await intBlob.arrayBuffer())).toEqual(
      new Uint8Array(await floatBlob.arrayBuffer()),
    );
  });
});
