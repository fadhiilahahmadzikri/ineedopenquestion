import type { ArchivePlatform } from '../../model/types';

export interface ZipPartPayload {
  filename: string;
  zipBytes: Uint8Array<ArrayBuffer>;
  partIndex: number;
  totalParts: number;
  fileCount: number;
  rawAudioBytes: number;
  summaryText: string;
  metadataJson: Record<string, unknown>;
}

export interface ArchiveTransport {
  readonly platform: ArchivePlatform;
  readonly maxPartBytes: number;
  sendTestPing(): Promise<void>;
  sendZipPart(part: ZipPartPayload): Promise<void>;
}
