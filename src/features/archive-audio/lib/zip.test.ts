import zlib from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { buildZipArchive, chunkArchiveItems } from './zip';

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
  it('writes valid local headers, CRC-32, DEFLATE text/workbook, and STORE audio bytes', () => {
    const metadata = Buffer.from('{"ok":true,"n":1}'.repeat(20));
    const xlsxFake = Buffer.from('PK\x03\x04-xlsx-placeholder'.repeat(8));
    const audioFake = Uint8Array.from({ length: 512 }, (_, idx) => (idx * 7) % 256);
    const zip = buildZipArchive([
      { name: 'manifest.json', data: metadata, compress: true },
      { name: 'jawaban-wawancara.xlsx', data: xlsxFake, compress: true },
      { name: 'audio/patient-journey/ses-1/01-P1__ans-1.webm', data: audioFake, compress: false },
    ]);

    const parsed = unzipForTest(zip);
    expect(parsed).toHaveLength(3);
    expect(parsed[0]?.name).toBe('manifest.json');
    expect(parsed[1]?.name).toBe('jawaban-wawancara.xlsx');
    expect(parsed[2]?.name).toBe('audio/patient-journey/ses-1/01-P1__ans-1.webm');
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

  it('accounts for once-per-session selfie cost when splitting chunks', () => {
    const selfieSizes: Record<string, number> = {
      'ses-1': 3 * 1024 * 1024,
      'ses-2': 3 * 1024 * 1024,
    };
    const items = [
      { id: 'a1', sessionId: 'ses-1', sizeBytes: 2 * 1024 * 1024 },
      { id: 'a2', sessionId: 'ses-1', sizeBytes: 2 * 1024 * 1024 },
      { id: 'a3', sessionId: 'ses-2', sizeBytes: 2 * 1024 * 1024 },
    ];

    const parts = chunkArchiveItems(items, 9 * 1024 * 1024, 512 * 1024, {
      keyOf: (item) => item.sessionId,
      costOf: (sessionId) => selfieSizes[sessionId] ?? 0,
    });

    // Chunk 1: ses-1 (selfie 3 MiB once + a1 2 MiB + a2 2 MiB = 7 MiB <= 8.5 MiB)
    // Adding ses-2 would add selfie 3 MiB + a3 2 MiB = 5 MiB -> 12 MiB > 8.5 MiB, so ses-2 starts Chunk 2
    expect(parts.map((p) => p.map((i) => i.id))).toEqual([['a1', 'a2'], ['a3']]);
  });
});
