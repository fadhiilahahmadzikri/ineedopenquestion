'use client';

import {
  buildExportExcelBlob,
  buildSessionsZipBlob,
  type BuildClientZipResult,
  type ExportSessionRecord,
} from '@/entities/session';

export type { BuildClientZipResult };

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
