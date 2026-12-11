'use client';

import {
  buildExportExcelBlob,
  buildSelfiesZipBlob,
  buildSessionsZipBlob,
  type BuildClientZipResult,
  type BuildSelfiesZipResult,
  type ExportSessionRecord,
} from '@/entities/session';

export type { BuildClientZipResult, BuildSelfiesZipResult };

export function buildClientExportZipBlob(options: {
  sessions: ReadonlyArray<ExportSessionRecord>;
  onAudioProgress?: (progress: { completed: number; total: number; bytes: number }) => void;
  onBuildingArchive?: () => void;
  signal?: AbortSignal;
}): Promise<BuildClientZipResult> {
  return buildSessionsZipBlob({
    ...options,
    buildExcelBlob: buildExportExcelBlob,
  });
}

export function buildClientSelfiesZipBlob(options: {
  sessions: ReadonlyArray<ExportSessionRecord>;
  onSelfieProgress?: (progress: { completed: number; total: number; bytes: number }) => void;
  onBuildingArchive?: () => void;
  signal?: AbortSignal;
}): Promise<BuildSelfiesZipResult> {
  return buildSelfiesZipBlob(options);
}
