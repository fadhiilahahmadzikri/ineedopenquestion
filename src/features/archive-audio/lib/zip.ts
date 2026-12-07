import { escapeCsvCell } from '@/shared/lib/utils';
import zlib from 'node:zlib';

export interface ZipEntryInput {
  name: string;
  data: Uint8Array;
  compress?: boolean;
  mtime?: Date;
}

export interface ArchiveManifestItem {
  answerId: string;
  sessionId: string;
  sessionStatus: 'in_progress' | 'completed' | 'abandoned';
  interviewSlug: string;
  interviewVersion: number;
  questionId: string;
  questionPrompt: string;
  inputMethod: string;
  polarity: string | null;
  transcript: string | null;
  transcriptSource: string;
  audioMime: string;
  audioDurationMs: number | null;
  audioSizeBytes: number;
  supersededAt: string | null;
  createdAt: string;
  archiveFilePath: string;
}

const LOCAL_FILE_HEADER_SIG = 0x04034b50;
const CENTRAL_DIR_HEADER_SIG = 0x02014b50;
const EOCD_SIG = 0x06054b50;
const UTF8_FLAG = 0x0800;
const METHOD_STORE = 0;
const METHOD_DEFLATE = 8;

function toDosDateTime(date: Date): { dosTime: number; dosDate: number } {
  const year = Math.max(1980, date.getUTCFullYear());
  const dosTime =
    ((date.getUTCHours() & 0x1f) << 11) |
    ((date.getUTCMinutes() & 0x3f) << 5) |
    ((date.getUTCSeconds() >> 1) & 0x1f);
  const dosDate =
    (((year - 1980) & 0x7f) << 9) |
    (((date.getUTCMonth() + 1) & 0x0f) << 5) |
    (date.getUTCDate() & 0x1f);
  return { dosTime, dosDate };
}

export function buildZipArchive(entries: ZipEntryInput[]): Uint8Array<ArrayBuffer> {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const cleanName = entry.name.replace(/^\/+/, '');
    const nameBytes = Buffer.from(cleanName, 'utf8');
    const raw = Buffer.from(entry.data.buffer, entry.data.byteOffset, entry.data.byteLength);
    const crc = zlib.crc32(raw) >>> 0;

    let method = METHOD_STORE;
    let payload = raw;
    if (entry.compress && raw.length > 0) {
      const deflated = zlib.deflateRawSync(raw, { level: 6 });
      if (deflated.length < raw.length) {
        method = METHOD_DEFLATE;
        payload = deflated;
      }
    }

    const { dosTime, dosDate } = toDosDateTime(entry.mtime ?? new Date());

    const localHeader = Buffer.alloc(30 + nameBytes.length);
    localHeader.writeUInt32LE(LOCAL_FILE_HEADER_SIG, 0);
    localHeader.writeUInt16LE(20, 4); // version needed: 2.0
    localHeader.writeUInt16LE(UTF8_FLAG, 6);
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBytes.length, 26);
    localHeader.writeUInt16LE(0, 28);
    nameBytes.copy(localHeader, 30);

    const centralHeader = Buffer.alloc(46 + nameBytes.length);
    centralHeader.writeUInt32LE(CENTRAL_DIR_HEADER_SIG, 0);
    centralHeader.writeUInt16LE(20, 4); // version made by
    centralHeader.writeUInt16LE(20, 6); // version needed
    centralHeader.writeUInt16LE(UTF8_FLAG, 8);
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBytes.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);
    nameBytes.copy(centralHeader, 46);

    localParts.push(localHeader, payload);
    centralParts.push(centralHeader);
    offset += localHeader.length + payload.length;
  }

  const centralSize = centralParts.reduce((acc, buf) => acc + buf.length, 0);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(EOCD_SIG, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  const merged = Buffer.concat([...localParts, ...centralParts, eocd]);
  const copy = new Uint8Array(new ArrayBuffer(merged.length));
  copy.set(merged);
  return copy;
}

export function chunkArchiveItems<T extends { sizeBytes: number }>(
  items: T[],
  maxPartBytes: number,
  reserveMetadataBytes = 128 * 1024,
): T[][] {
  if (items.length === 0) return [];
  const effectiveCap = Math.max(256 * 1024, maxPartBytes - reserveMetadataBytes);
  const chunks: T[][] = [];
  let current: T[] = [];
  let currentBytes = 0;

  for (const item of items) {
    const itemSize = Math.max(0, item.sizeBytes);
    if (current.length > 0 && currentBytes + itemSize > effectiveCap) {
      chunks.push(current);
      current = [];
      currentBytes = 0;
    }
    current.push(item);
    currentBytes += itemSize;
  }

  if (current.length > 0) {
    chunks.push(current);
  }
  return chunks;
}

export function buildArchiveManifestCsv(items: ArchiveManifestItem[]): string {
  const header = [
    'archiveFilePath',
    'interviewSlug',
    'version',
    'sessionId',
    'sessionStatus',
    'questionId',
    'questionPrompt',
    'inputMethod',
    'polarity',
    'transcript',
    'transcriptSource',
    'audioMime',
    'audioDurationMs',
    'audioSizeBytes',
    'supersededAt',
    'createdAt',
  ];

  const lines = [header.join(',')];
  for (const item of items) {
    lines.push(
      [
        item.archiveFilePath,
        item.interviewSlug,
        item.interviewVersion,
        item.sessionId,
        item.sessionStatus,
        item.questionId,
        item.questionPrompt,
        item.inputMethod,
        item.polarity,
        item.transcript,
        item.transcriptSource,
        item.audioMime,
        item.audioDurationMs,
        item.audioSizeBytes,
        item.supersededAt,
        item.createdAt,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return `\uFEFF${lines.join('\r\n')}`;
}
