export type ExportFormat = 'xlsx' | 'json' | 'zip';

export interface ExportAnswerRecord {
  answerId: string;
  questionNumber: number;
  questionId: string;
  questionPrompt: string;
  inputMethod: 'voice' | 'tap' | 'skip';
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
  status: string;
  startedAt: string;
  completedAt: string | null;
  selfieUrl?: string | null;
  selfieDownloadUrl?: string | null;
  selfieFile?: string | null;
  selfieCapturedAt?: string | null;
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
