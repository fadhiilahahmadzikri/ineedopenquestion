import type { Polarity } from '@/entities/interview/@x/answer';
import type { StorageProviderId } from '@/shared/api';
import {
  PREVIOUSLY_ANSWERED_CAPTURE_REASON,
  type CanonicalInputMethod,
  type SessionStatus,
} from '@/shared/config';

export type InputMethod = CanonicalInputMethod;
export type TranscriptSource = 'web_speech' | 'server_stt' | 'none';
export type TranscriptStatus = 'none' | 'pending' | 'done' | 'failed';

export interface ActiveAnswerRecord {
  id: string;
  questionId: string;
  inputMethod: InputMethod;
  polarity: Polarity | null;
  transcript: string | null;
  transcriptSource: TranscriptSource;
  transcriptStatus: TranscriptStatus;
  transcriptError: string | null;
  transcriptConfidence: number | null;
  audioPath: string | null;
  audioStorageProvider: StorageProviderId | null;
  audioMime: string | null;
  audioDurationMs: number | null;
  audioSizeBytes: number | null;
  audioArchivedAt: string | null;
  degradedReason?: string | null;
  createdAt: string;
}

export interface StorageProviderQuotaSummary {
  audioFileCount: number;
  audioBytes: number;
  selfieFileCount: number;
  selfieBytes: number;
  totalBytes: number;
}

export interface AudioStorageStats {
  storedFileCount: number;
  storedTotalBytes: number;
  unarchivedCompletedCount: number;
  unarchivedCompletedBytes: number;
  unarchivedAbandonedCount: number;
  unarchivedAbandonedBytes: number;
  unarchivedInProgressCount: number;
  unarchivedInProgressBytes: number;
  archivedStillInStorageCount: number;
  archivedStillInStorageBytes: number;
  byProvider: {
    r2: StorageProviderQuotaSummary;
    supabase: StorageProviderQuotaSummary;
  };
}

export interface SupabaseTableSizeEntry {
  tableName: string;
  totalBytes: number;
  rowEstimate: number;
}

export interface SupabaseDatabaseQuotaStats {
  databaseBytes: number;
  quotaBytes: number;
  publicSchemaBytes: number;
  systemOverheadBytes: number;
  tableSizes: SupabaseTableSizeEntry[];
  purgeableBackedUpSessionsCount: number;
  purgeableBackedUpAnswersCount: number;
  purgeableBackedUpAudioPathsCount: number;
  activeLiveSessionsCount: number;
}

export interface UnarchivedAudioCandidate {
  answerId: string;
  sessionId: string;
  sessionStatus: SessionStatus;
  interviewId: string;
  interviewSlug: string;
  definition: Record<string, unknown>;
  questionId: string;
  inputMethod: InputMethod;
  polarity: Polarity | null;
  transcript: string | null;
  transcriptSource: TranscriptSource;
  audioPath: string;
  audioStorageProvider: StorageProviderId;
  audioMime: string;
  audioDurationMs: number | null;
  audioSizeBytes: number;
  supersededAt: string | null;
  createdAt: string;
}

export interface AnswerAttemptRecord extends ActiveAnswerRecord {
  supersededAt: string | null;
  supersededReason: 'replaced' | 'branch_changed' | null;
}

export interface ReviewAnswerItem {
  answerId: string;
  questionId: string;
  prompt: string;
  type: 'open' | 'binary';
  inputMethod: InputMethod;
  degradedReason?: string | null;
  polarity: Polarity | null;
  polarityLabel: string | null;
  transcript: string | null;
  transcriptStatus: TranscriptStatus;
  transcriptError: string | null;
  audioUrl: string | null;
}

export function isPreviouslyAnsweredRecord(item: {
  inputMethod: string;
  degradedReason?: string | null;
}): boolean {
  return item.inputMethod === 'skip' && item.degradedReason === PREVIOUSLY_ANSWERED_CAPTURE_REASON;
}
