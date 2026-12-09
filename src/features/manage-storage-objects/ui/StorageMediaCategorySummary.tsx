'use client';

import {
  AtomicSubMetric,
  type QuotaMediaCategoryPurgeTarget,
  type StorageProviderQuotaSummary,
} from '@/entities/answer';
import type { StorageProviderId } from '@/shared/api';
import { formatBytes } from '@/shared/lib/utils';

interface StorageMediaCategorySummaryProps {
  provider: StorageProviderId;
  providerLabel: string;
  bucketAudioCount: number;
  bucketAudioBytes: number;
  bucketImageCount: number;
  bucketImageBytes: number;
  providerStats?: StorageProviderQuotaSummary;
  purgingMediaKey?: string | null;
  onPurgeCategory?: (target: QuotaMediaCategoryPurgeTarget) => void;
}

export function StorageMediaCategorySummary({
  provider,
  providerLabel,
  bucketAudioCount,
  bucketAudioBytes,
  bucketImageCount,
  bucketImageBytes,
  providerStats,
  purgingMediaKey = null,
  onPurgeCategory,
}: StorageMediaCategorySummaryProps) {
  if (!onPurgeCategory) return null;

  const dbAudioCount = providerStats?.audioFileCount ?? 0;
  const dbAudioBytes = providerStats?.audioBytes ?? 0;
  const dbSelfieCount = providerStats?.selfieFileCount ?? 0;
  const dbSelfieBytes = providerStats?.selfieBytes ?? 0;

  const effectiveAudioCount = Math.max(bucketAudioCount, dbAudioCount);
  const effectiveAudioBytes = Math.max(bucketAudioBytes, dbAudioBytes);
  const effectiveSelfieCount = Math.max(bucketImageCount, dbSelfieCount);
  const effectiveSelfieBytes = Math.max(bucketImageBytes, dbSelfieBytes);

  const audioNote =
    bucketAudioCount === 0 && dbAudioCount > 0
      ? `${dbAudioCount} tautan DB tersisa`
      : bucketAudioCount > dbAudioCount && dbAudioCount > 0
        ? `${dbAudioCount} terhubung DB`
        : undefined;
  const selfieNote =
    bucketImageCount === 0 && dbSelfieCount > 0
      ? `${dbSelfieCount} tautan DB tersisa`
      : bucketImageCount > dbSelfieCount && dbSelfieCount > 0
        ? `${dbSelfieCount} terhubung DB`
        : undefined;

  return (
    <div className="grid grid-cols-2 gap-2 pt-1.5">
      <AtomicSubMetric
        label="Rekaman Audio"
        value={
          bucketAudioCount > 0
            ? `${bucketAudioCount} file (${formatBytes(bucketAudioBytes)})`
            : `${dbAudioCount} file (${formatBytes(dbAudioBytes)})`
        }
        subNote={audioNote}
        purge={{
          ariaLabel: `Purge Rekaman Audio ${providerLabel}`,
          tooltip:
            effectiveAudioCount > 0
              ? `Purge semua rekaman audio di ${providerLabel}`
              : 'Tidak ada rekaman audio untuk di-purge',
          disabled: effectiveAudioCount === 0,
          pending: purgingMediaKey === `${provider}:audio`,
          onTrigger: () =>
            onPurgeCategory({
              provider,
              mediaCategory: 'audio',
              fileCount: effectiveAudioCount,
              bytes: effectiveAudioBytes,
            }),
        }}
      />

      <AtomicSubMetric
        label="Foto Selfie"
        value={
          bucketImageCount > 0
            ? `${bucketImageCount} file (${formatBytes(bucketImageBytes)})`
            : `${dbSelfieCount} file (${formatBytes(dbSelfieBytes)})`
        }
        subNote={selfieNote}
        purge={{
          ariaLabel: `Purge Foto Selfie ${providerLabel}`,
          tooltip:
            effectiveSelfieCount > 0
              ? `Purge semua foto selfie di ${providerLabel}`
              : 'Tidak ada foto selfie untuk di-purge',
          disabled: effectiveSelfieCount === 0,
          pending: purgingMediaKey === `${provider}:selfie`,
          onTrigger: () =>
            onPurgeCategory({
              provider,
              mediaCategory: 'selfie',
              fileCount: effectiveSelfieCount,
              bytes: effectiveSelfieBytes,
            }),
        }}
      />
    </div>
  );
}
