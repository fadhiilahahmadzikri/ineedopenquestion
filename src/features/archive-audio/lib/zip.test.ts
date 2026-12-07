import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildArchiveManifestCsv, buildZipArchive, chunkArchiveItems } from './zip';

interface ParsedZipEntry {
  name: string;
  method: number;
  crc32: number;
  data: Buffer;
}

function unzipForTest(zipBytes: Uint8Array): ParsedZipEntry[] {
  const buf = Buffer.from(zipBytes);
  const out: ParsedZipEntry[] = [];
  let offset = 0;

  while (offset + 30 <= buf.length && buf.readUInt32LE(offset) === 0x04034b50) {
    const method = buf.readUInt16LE(offset + 8);
    const crc = buf.readUInt32LE(offset + 14);
    const compressedSize = buf.readUInt32LE(offset + 18);
    const uncompressedSize = buf.readUInt32LE(offset + 22);
    const nameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);

    const name = buf.toString('utf8', offset + 30, offset + 30 + nameLen);
    const dataStart = offset + 30 + nameLen + extraLen;
    const rawSlice = buf.subarray(dataStart, dataStart + compressedSize);
    const data = method === 8 ? zlib.inflateRawSync(rawSlice) : Buffer.from(rawSlice);

    expect(data.length).toBe(uncompressedSize);
    expect(zlib.crc32(data) >>> 0).toBe(crc);

    out.push({ name, method, crc32: crc, data });
    offset = dataStart + compressedSize;
  }

  expect(buf.readUInt32LE(offset)).toBe(0x02014b50);
  const eocdSigOffset = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  expect(eocdSigOffset).toBeGreaterThan(offset);
  expect(buf.readUInt16LE(eocdSigOffset + 10)).toBe(out.length);

  return out;
}

describe('PKZIP builder and chunk splitter', () => {
  it('writes valid local headers, CRC-32, DEFLATE text, and STORE audio bytes', () => {
    const csv = buildArchiveManifestCsv([
      {
        answerId: 'ans-1',
        sessionId: 'ses-1',
        sessionStatus: 'completed',
        interviewSlug: 'patient-journey',
        interviewVersion: 1,
        questionId: 'P1',
        questionPrompt: 'Boleh saya tahu nama Bapak atau Ibu?',
        inputMethod: 'voice',
        polarity: null,
        transcript: 'Nama saya "Budi", guru',
        transcriptSource: 'web_speech',
        audioMime: 'audio/webm',
        audioDurationMs: 3200,
        audioSizeBytes: 512,
        supersededAt: null,
        createdAt: '2026-12-07T00:00:00.000Z',
        archiveFilePath: 'audio/patient-journey/ses-1/P1__ans-1.webm',
      },
    ]);

    const audioFake = Uint8Array.from({ length: 512 }, (_, idx) => (idx * 7) % 256);
    const zip = buildZipArchive([
      { name: 'manifest.json', data: Buffer.from('{"ok":true,"n":1}'.repeat(20)), compress: true },
      { name: 'transcripts.csv', data: Buffer.from(csv, 'utf8'), compress: true },
      { name: 'audio/patient-journey/ses-1/P1__ans-1.webm', data: audioFake, compress: false },
    ]);

    const parsed = unzipForTest(zip);
    expect(parsed).toHaveLength(3);
    expect(parsed[0]?.name).toBe('manifest.json');
    expect(parsed[1]?.name).toBe('transcripts.csv');
    expect(parsed[1]?.data.toString('utf8')).toContain('"Nama saya ""Budi"", guru"');
    expect(parsed[2]?.name).toBe('audio/patient-journey/ses-1/P1__ans-1.webm');
    expect(parsed[2]?.method).toBe(0);
    expect(new Uint8Array(parsed[2]?.data ?? [])).toEqual(audioFake);
  });

  it('splits items cleanly by byte cap while preserving oversized standalone items', () => {
    const items = [
      { id: '1', sizeBytes: 4 * 1024 * 1024 },
      { id: '2', sizeBytes: 4 * 1024 * 1024 },
      { id: '3', sizeBytes: 4 * 1024 * 1024 },
      { id: '4', sizeBytes: 9_500_000 },
    ];

    const discordParts = chunkArchiveItems(items, 9 * 1024 * 1024);
    expect(discordParts.map((p) => p.map((i) => i.id))).toEqual([['1', '2'], ['3'], ['4']]);

    const telegramParts = chunkArchiveItems(items, 40 * 1024 * 1024);
    expect(telegramParts).toHaveLength(1);
    expect(telegramParts[0]).toHaveLength(4);
  });
});
