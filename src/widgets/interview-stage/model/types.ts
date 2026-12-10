import type { TranscriptSource, TranscriptStatus } from '@/entities/answer';
import type { Polarity } from '@/entities/interview';
import type { StorageProviderId } from '@/shared/api';

export type PostRecordMode =
  | 'closed'
  | 'ready'
  | 'skepticism_check'
  | 'transcribing'
  | 'picking'
  | 'confirming'
  | 'completing_check'
  | 'completing_message';

export interface PendingDraft {
  questionId: string;
  answerId: string;
  blob: Blob | null;
  mime: string;
  durationMs: number;
  audioPath: string | null;
  audioStorageProvider: StorageProviderId | null;
  audioSizeBytes: number | null;
  audioUploaded: boolean;
  transcript: string | null;
  transcriptSource: TranscriptSource;
  transcriptStatus: TranscriptStatus;
  confidence: number | null;
  polarity: Polarity | null;
  strategy: 'concurrent' | 'audio_only' | 'tap_only';
  degradedReason: string | null;
}
