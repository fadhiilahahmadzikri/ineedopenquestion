import type { AppError } from '@/shared/lib/errors';
import type { Result } from '@/shared/lib/result';
import type {
  SignedUploadInstruction,
  StorageMediaKind,
  StorageProviderId,
} from './contracts';

export interface HeadObjectResult {
  exists: true;
  contentLength: number | null;
  contentType: string | null;
}

export interface StoredObjectSummary {
  key: string;
  sizeBytes: number;
  lastModifiedMs: number;
}

export interface StorageDriver {
  readonly id: StorageProviderId;
  getMissingConfigKeys(): string[];
  isConfigured(): boolean;
  createSignedUpload(input: {
    kind: StorageMediaKind;
    key: string;
    contentType: string;
    maxBytes: number;
    expiresInSeconds?: number;
  }): Promise<Result<SignedUploadInstruction, AppError>>;
  headObject(input: {
    kind: StorageMediaKind;
    key: string;
  }): Promise<Result<HeadObjectResult | null, AppError>>;
  readRange(input: {
    kind: StorageMediaKind;
    key: string;
    start: number;
    end: number;
  }): Promise<Result<Uint8Array | null, AppError>>;
  download(input: {
    kind: StorageMediaKind;
    key: string;
  }): Promise<Result<Uint8Array | null, AppError>>;
  putObject(input: {
    kind: StorageMediaKind;
    key: string;
    body: Uint8Array;
    contentType: string;
    cacheControl?: string;
  }): Promise<Result<void, AppError>>;
  createSignedReadUrl(input: {
    kind: StorageMediaKind;
    key: string;
    expiresInSeconds: number;
  }): Promise<Result<string | null, AppError>>;
  removeObjects(input: {
    kind: StorageMediaKind;
    keys: string[];
  }): Promise<Result<void, AppError>>;
  listObjects(input: {
    kind: StorageMediaKind;
    prefix?: string;
  }): Promise<Result<StoredObjectSummary[], AppError>>;
}
