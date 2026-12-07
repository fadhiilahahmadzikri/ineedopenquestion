import type { Polarity } from '@/entities/interview/@x/answer';

export type InputMethod = 'voice' | 'tap' | 'skip';
export type TranscriptSource = 'web_speech' | 'server_stt' | 'none';

export interface ActiveAnswerRecord {
  id: string;
  questionId: string;
  inputMethod: InputMethod;
  polarity: Polarity | null;
  transcript: string | null;
  transcriptSource: TranscriptSource;
  transcriptConfidence: number | null;
  audioPath: string | null;
  audioMime: string | null;
  audioDurationMs: number | null;
  audioSizeBytes: number | null;
  createdAt: string;
}

export interface AnswerAttemptRecord extends ActiveAnswerRecord {
  supersededAt: string | null;
  supersededReason: 'replaced' | 'branch_changed' | null;
}

export interface ReviewAnswerItem {
  questionId: string;
  prompt: string;
  type: 'open' | 'binary';
  inputMethod: InputMethod;
  polarity: Polarity | null;
  polarityLabel: string | null;
  transcript: string | null;
  audioUrl: string | null;
}
