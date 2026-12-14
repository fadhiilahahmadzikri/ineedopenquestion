import type { ArchiveBatchMilestone, ArchiveStageKey } from '@/shared/config';

export type ArchivePlatform =
  | 'discord_webhook'
  | 'telegram_bot'
  | 'generic_webhook'
  | 'google_drive';

export type ArchiveBatchStatus = 'sending' | 'sent' | 'completed' | 'failed';

export type ArchiveDestinationConfig =
  | {
      platform: 'discord_webhook';
      webhookUrl: string;
      username?: string;
    }
  | {
      platform: 'telegram_bot';
      botToken: string;
      chatId: string;
      threadId?: number;
    }
  | {
      platform: 'generic_webhook';
      url: string;
      authHeader?: string;
    }
  | {
      platform: 'google_drive';
      refreshToken: string;
      folderId: string;
      folderName: string;
      accountEmail?: string;
    };

export interface MaskedDestinationMeta {
  username?: string;
  chatId?: string;
  threadId?: number;
  folderName?: string;
  accountEmail?: string;
  urlHost?: string;
}

export interface MaskedDestination {
  id: string;
  name: string;
  platform: ArchivePlatform;
  maskedTarget: string;
  isEnabled: boolean;
  credentialHealthy?: boolean;
  meta?: MaskedDestinationMeta;
  createdAt: string;
}

export interface DiscoveredTelegramChat {
  chatId: string;
  chatType: 'private' | 'group' | 'supergroup' | 'channel' | 'unknown';
  title: string;
  username: string | null;
  threadId: number | null;
}

export interface ArchiveBatchSummary {
  id: string;
  interviewId: string | null;
  destinationIds: string[];
  status: ArchiveBatchStatus;
  fileCount: number;
  totalAudioBytes: number;
  zipPartCount: number;
  deletedFromStorage: boolean;
  errorMessage: string | null;
  currentStage?: ArchiveStageKey | null;
  milestones?: ArchiveBatchMilestone[];
  createdAt: string;
  completedAt: string | null;
}

export interface ArchiveBatchRunResult {
  batchId: string;
  archivedCount: number;
  deletedCount: number;
  freedBytes: number;
  partsSent: number;
  missingFromStorageCount: number;
  remainingFiles: number;
  remainingBytes: number;
}

export interface ArchiveBatchEnqueueResult {
  queued: boolean;
  batch: ArchiveBatchSummary | null;
  runResult: ArchiveBatchRunResult;
}
