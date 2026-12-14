import type { WhisperVerbosePayload } from './srt';

export type Ms = number;

export type SrtRenderPreset = 'mascot_bubble' | 'standard_subtitle';

export type TranscriptExportFormat = 'srt' | 'vtt' | 'txt' | 'json';

export interface SilenceInterval {
  startMs: Ms;
  endMs: Ms;
  durationMs: Ms;
}

export interface ChunkPlan {
  index: number;
  coreStartMs: Ms;
  coreEndMs: Ms;
  extStartMs: Ms;
  extEndMs: Ms;
}

export interface Manifest {
  sourceSha256: string;
  durationMs: Ms;
  model: string;
  language: string;
  paramsHash: string;
  planHash: string;
  chunks: ChunkPlan[];
}

export interface IrWord {
  text: string;
  startMs: Ms;
  endMs: Ms;
  chunkIndex: number;
  segmentId: number;
  wordIndex: number;
  qualityFlags?: string[];
}

export interface IrSegmentMeta {
  chunkIndex: number;
  id: number;
  startMs: Ms;
  endMs: Ms;
  text: string;
  avgLogprob: number;
  compressionRatio: number;
  noSpeechProb: number;
  flags: string[];
  dropped: boolean;
}

export interface SeamReport {
  index: number;
  boundaryMs: Ms;
  cutMs: Ms;
  method: 'common-gap' | 'text-align' | 'midpoint';
  degraded: boolean;
  divergence?: number;
  flags: string[];
}

export interface CanonicalTranscriptIr {
  version: 1;
  durationMs: Ms;
  model: string;
  language: string;
  words: IrWord[];
  segments: IrSegmentMeta[];
  seams: SeamReport[];
  flags: string[];
}

export interface TimedSrtWord {
  text: string;
  startSec: number;
  endSec: number;
}

export interface RenderCueMs {
  index: number;
  startMs: Ms;
  endMs: Ms;
  lines: string[];
  text: string;
  words: TimedSrtWord[];
}

export interface RawGroqChunkRecord {
  chunkIndex: number;
  extStartMs: Ms;
  extEndMs: Ms;
  payload: WhisperVerbosePayload;
}

export interface GroqLimitsSnapshot {
  model: 'whisper-large-v3' | 'whisper-large-v3-turbo';
  headroomPct: number;
  rpmLimit: number;
  rpmEffective: number;
  rpdLimit: number;
  rpdEffective: number;
  ashLimit: number;
  ashEffective: number;
  asdLimit: number;
  asdEffective: number;
}

export interface GroqBudgetOverview {
  configured: boolean;
  limits: GroqLimitsSnapshot;
  used: {
    rpm: number;
    rpd: number;
    ashSeconds: number;
    asdSeconds: number;
  };
  remaining: {
    rpm: number;
    rpd: number;
    ashSeconds: number;
    asdSeconds: number;
  };
  pausedUntil: string | null;
  last429At: string | null;
  lastReason: string | null;
  cacheStats: {
    entriesCount: number;
    totalHits: number;
    savedBilledSeconds: number;
  };
  recentAttempts: Array<{
    id: string;
    model: string;
    statusCode: number;
    billedSeconds: number;
    latencyMs: number;
    errorCode: string | null;
    createdAt: string;
  }>;
}

export type SttConnectorProviderId = 'groq';

export type SttConnectorHealth =
  | 'ready'
  | 'disabled'
  | 'cooldown'
  | 'quota_exhausted'
  | 'invalid_key';

export interface MaskedSttConnector {
  id: string;
  tenantId: string;
  provider: SttConnectorProviderId;
  name: string;
  maskedKey: string;
  isEnabled: boolean;
  priority: number;
  health: SttConnectorHealth;
  cooldownUntil: string | null;
  quotaExhaustedUntil: string | null;
  invalidKeyReason: string | null;
  lastErrorMessage: string | null;
  lastUsedAt: string | null;
  usageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TenantSttConnectorsOverview {
  tenantId: string;
  roundRobinEnabled: boolean;
  showRoundRobinToggle: boolean;
  connections: MaskedSttConnector[];
  activeCount: number;
  healthyCount: number;
}
