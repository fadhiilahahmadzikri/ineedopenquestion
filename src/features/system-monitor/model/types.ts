import type { AudioStorageStats, SupabaseDatabaseQuotaStats } from '@/entities/answer';
import type { GroqBudgetOverview } from '@/shared/lib/stt';

export interface KeepaliveStatus {
  lastPingAt: string;
  pingCount: number;
  ageHours: number;
  stale: boolean;
}

export interface DbBackupRunRecord {
  id: string;
  runId: string;
  status: 'success' | 'failed';
  stage: string;
  errorMessage: string | null;
  warnings: string | null;
  fileName: string | null;
  sha256: string | null;
  dbSizeBytes: number | null;
  dumpBytes: number | null;
  encryptedBytes: number | null;
  driveBackupBytes: number | null;
  driveFreeBytes: number | null;
  drillPassed: boolean | null;
  runUrl: string | null;
  startedAt: string;
  finishedAt: string;
  durationSeconds: number;
  stale: boolean;
}

export interface SystemMonitorOverview {
  storage: AudioStorageStats;
  database: SupabaseDatabaseQuotaStats;
  keepalive: KeepaliveStatus | null;
  backupRuns: DbBackupRunRecord[];
  groqBudget: GroqBudgetOverview;
}
