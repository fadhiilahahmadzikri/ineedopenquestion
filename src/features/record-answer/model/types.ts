import type { CaptureStrategy, DegradeReason } from '@/shared/lib/voice';

export interface RecordedDraft {
  answerId: string;
  blob: Blob | null;
  mime: string;
  durationMs: number;
  browserTranscript: string | null;
  transcriptSource: 'web_speech' | 'server_stt' | 'none';
  confidence: number | null;
  strategy: CaptureStrategy;
  degraded: DegradeReason | null;
}

export type RecordErrorReason =
  | 'denied'
  | 'no-device'
  | 'busy'
  | 'unsupported'
  | 'insecure'
  | 'in-app'
  | 'too-short';
