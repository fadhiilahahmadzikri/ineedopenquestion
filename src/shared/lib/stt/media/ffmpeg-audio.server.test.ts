import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import {
  extractFlacChunkBuffer,
  normalizeToMasterFlac,
  withTempAudioWorkDir,
} from './ffmpeg-audio.server';

function createSilentPlusToneWav(sampleRate = 16_000): ArrayBuffer {
  const durationSec = 2.0;
  const totalSamples = Math.floor(sampleRate * durationSec);
  const dataBytes = totalSamples * 2;
  const buf = Buffer.alloc(44 + dataBytes);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataBytes, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataBytes, 40);

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const isTone = (t >= 0.05 && t <= 0.6) || (t >= 1.4 && t <= 1.9);
    const val = isTone ? Math.round(Math.sin(2 * Math.PI * 440 * t) * 14_000) : 0;
    buf.writeInt16LE(val, 44 + i * 2);
  }
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

describe('ffmpeg-audio.server (A1-A5 FLAC normalization & silence detection)', () => {
  it('normalizes input WAV to 16 kHz mono FLAC, validates duration, detects >=300ms silence, and slices lossless chunks', async () => {
    const wavBuffer = createSilentPlusToneWav();

    await withTempAudioWorkDir(async (workDir) => {
      const master = await normalizeToMasterFlac(workDir, wavBuffer, 'wav');

      expect(master.durationMs).toBeGreaterThanOrEqual(1900);
      expect(master.durationMs).toBeLessThanOrEqual(2100);
      expect(master.masterSha256).toMatch(/^[a-f0-9]{64}$/);
      expect(master.silences.length).toBeGreaterThanOrEqual(1);
      expect(master.silences[0]!.durationMs).toBeGreaterThanOrEqual(300);

      const chunk = await extractFlacChunkBuffer(workDir, master.masterPath, {
        index: 0,
        extStartMs: 0,
        extEndMs: 1_000,
      });
      expect(chunk.subarray(0, 4).toString('ascii')).toBe('fLaC');
    });
  });
});
