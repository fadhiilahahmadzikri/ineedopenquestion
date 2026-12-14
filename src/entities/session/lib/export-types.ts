import type { CanonicalInputMethod } from '@/shared/config';

export type ExportFormat = 'xlsx' | 'json' | 'zip' | 'selfies_zip';

export type SelfieConfigMode = 'disabled' | 'optional' | 'required';

export type SparseSelfieReasonCode =
  | 'missing_from_storage'
  | 'disabled_by_config'
  | 'skipped_optional'
  | 'session_incomplete'
  | 'not_captured';

export interface DownloadedSelfieReportEntry {
  sessionId: string;
  interviewId: string;
  interviewTitle: string;
  interviewSlug: string;
  respondentName: string | null;
  archiveFile: string;
  capturedAt: string | null;
  sizeBytes: number;
}

export interface SparseSelfieReportEntry {
  sessionId: string;
  interviewId: string;
  interviewTitle: string;
  interviewSlug: string;
  respondentName: string | null;
  sessionStatus: string;
  selfieMode: SelfieConfigMode | null;
  reasonCode: SparseSelfieReasonCode;
  reasonLabel: string;
  startedAt: string;
  completedAt: string | null;
}

export interface SelfieSparseReport {
  exportedAt: string;
  totalSessions: number;
  downloadedCount: number;
  sparseCount: number;
  breakdownByReason: Record<SparseSelfieReasonCode, number>;
  downloadedFiles: DownloadedSelfieReportEntry[];
  sparseSessions: SparseSelfieReportEntry[];
}

export interface ExportAnswerRecord {
  answerId: string;
  questionNumber: number;
  questionId: string;
  questionPrompt: string;
  inputMethod: CanonicalInputMethod;
  degradedReason?: string | null;
  polarity: 'positive' | 'negative' | null;
  polarityLabel: string | null;
  transcript: string | null;
  transcriptSource: 'web_speech' | 'server_stt' | 'none';
  transcriptStatus?: 'none' | 'pending' | 'done' | 'failed';
  audioDurationMs: number | null;
  audioMime: string | null;
  audioSizeBytes: number | null;
  audioArchivedAt: string | null;
  audioStreamUrl: string | null;
  audioDownloadUrl: string | null;
  audioFile: string | null;
  supersededAt: string | null;
  supersededReason: 'replaced' | 'branch_changed' | null;
  createdAt: string;
}

export interface ExportSessionRecord {
  sessionId: string;
  interviewId: string;
  interviewTitle: string;
  interviewSlug: string;
  respondentName: string | null;
  respondentAge?: number | null;
  status: string;
  startedAt: string;
  completedAt: string | null;
  selfieUrl?: string | null;
  selfieDownloadUrl?: string | null;
  selfieFile?: string | null;
  selfieCapturedAt?: string | null;
  selfieMode?: SelfieConfigMode;
  answers: ExportAnswerRecord[];
}

export interface ExportSessionsPagePayload {
  page: number;
  pageSize: number;
  totalSessions: number;
  totalPages: number;
  hasNextPage: boolean;
  sessions: ExportSessionRecord[];
}
