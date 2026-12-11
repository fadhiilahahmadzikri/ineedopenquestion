import { formatSessionStatusLabel } from '@/shared/i18n';
import { formatBytes } from '@/shared/lib/utils';
import type {
  DownloadedSelfieReportEntry,
  ExportSessionRecord,
  SelfieConfigMode,
  SelfieSparseReport,
  SparseSelfieReasonCode,
  SparseSelfieReportEntry,
} from './export-types';

const SPARSE_REASON_LABELS: Record<SparseSelfieReasonCode, string> = {
  missing_from_storage: 'Referensi foto ada, tetapi berkas tidak ditemukan di penyimpanan',
  disabled_by_config: 'Fitur selfie dinonaktifkan pada konfigurasi wawancara',
  skipped_optional: 'Opsional: narasumber melewati pengambilan foto selfie',
  session_incomplete: 'Sesi belum selesai sebelum tahap pengambilan foto selfie',
  not_captured: 'Foto selfie tidak tercatat pada sesi ini',
};

const SELFIE_MODE_LABELS: Record<SelfieConfigMode, string> = {
  disabled: 'Nonaktif',
  optional: 'Opsional',
  required: 'Wajib',
};

export function classifySparseSelfieReason(
  session: Pick<ExportSessionRecord, 'status' | 'selfieMode'>,
  fetchErrorNote?: string,
): { code: SparseSelfieReasonCode; label: string } {
  if (fetchErrorNote) {
    return {
      code: 'missing_from_storage',
      label: `${SPARSE_REASON_LABELS.missing_from_storage} (${fetchErrorNote})`,
    };
  }
  if (session.selfieMode === 'disabled') {
    return { code: 'disabled_by_config', label: SPARSE_REASON_LABELS.disabled_by_config };
  }
  if (session.status !== 'completed') {
    return { code: 'session_incomplete', label: SPARSE_REASON_LABELS.session_incomplete };
  }
  if (session.selfieMode === 'optional') {
    return { code: 'skipped_optional', label: SPARSE_REASON_LABELS.skipped_optional };
  }
  return { code: 'not_captured', label: SPARSE_REASON_LABELS.not_captured };
}

/**
 * Builds a structured summary of downloaded selfie images and sparse (missing) sessions
 * so admins see both coverage totals and exact reasons per respondent.
 */
export function buildSelfieSparseReport(input: {
  sessions: ReadonlyArray<ExportSessionRecord>;
  downloadedBySessionId: ReadonlyMap<string, { archiveFile: string; sizeBytes: number }>;
  failedReasonBySessionId: ReadonlyMap<string, string>;
  exportedAt?: string;
}): SelfieSparseReport {
  const downloadedFiles: DownloadedSelfieReportEntry[] = [];
  const sparseSessions: SparseSelfieReportEntry[] = [];
  const breakdownByReason: Record<SparseSelfieReasonCode, number> = {
    missing_from_storage: 0,
    disabled_by_config: 0,
    skipped_optional: 0,
    session_incomplete: 0,
    not_captured: 0,
  };

  for (const session of input.sessions) {
    const downloaded = input.downloadedBySessionId.get(session.sessionId);
    if (downloaded) {
      downloadedFiles.push({
        sessionId: session.sessionId,
        interviewId: session.interviewId,
        interviewTitle: session.interviewTitle,
        interviewSlug: session.interviewSlug,
        respondentName: session.respondentName,
        archiveFile: downloaded.archiveFile,
        capturedAt: session.selfieCapturedAt ?? null,
        sizeBytes: downloaded.sizeBytes,
      });
      continue;
    }

    const reason = classifySparseSelfieReason(
      session,
      input.failedReasonBySessionId.get(session.sessionId),
    );
    breakdownByReason[reason.code] += 1;
    sparseSessions.push({
      sessionId: session.sessionId,
      interviewId: session.interviewId,
      interviewTitle: session.interviewTitle,
      interviewSlug: session.interviewSlug,
      respondentName: session.respondentName,
      sessionStatus: session.status,
      selfieMode: session.selfieMode ?? null,
      reasonCode: reason.code,
      reasonLabel: reason.label,
      startedAt: session.startedAt,
      completedAt: session.completedAt,
    });
  }

  return {
    exportedAt: input.exportedAt ?? new Date().toISOString(),
    totalSessions: input.sessions.length,
    downloadedCount: downloadedFiles.length,
    sparseCount: sparseSessions.length,
    breakdownByReason,
    downloadedFiles,
    sparseSessions,
  };
}

function formatIsoDate(iso: string | null): string {
  if (!iso) return '-';
  const parsed = new Date(iso);
  return Number.isNaN(parsed.getTime()) ? iso : parsed.toLocaleString('id-ID');
}

/**
 * Formats a concise human-readable Indonesian report detailing sparse and downloaded
 * selfie entries inside bulk image ZIP archives.
 */
export function formatSelfieSparseReportText(report: SelfieSparseReport): string {
  const lines: string[] = [
    'LAPORAN EKSPOR FOTO SELFIE MASSAL',
    `Waktu Ekspor        : ${formatIsoDate(report.exportedAt)}`,
    `Total Sesi Diperiksa: ${report.totalSessions}`,
    `Foto Diunduh        : ${report.downloadedCount}`,
    `Tanpa Foto (Sparse) : ${report.sparseCount}`,
    '',
    'RINGKASAN PENYEBAB SPARSE',
  ];

  const reasonEntries = (Object.entries(report.breakdownByReason) as Array<[SparseSelfieReasonCode, number]>).filter(
    ([, count]) => count > 0,
  );

  if (reasonEntries.length === 0) {
    lines.push('- Semua sesi memiliki foto selfie.');
  } else {
    for (const [code, count] of reasonEntries) {
      lines.push(`- ${SPARSE_REASON_LABELS[code]}: ${count} sesi`);
    }
  }

  if (report.sparseSessions.length > 0) {
    lines.push('', 'DAFTAR NARASUMBER TANPA FOTO');
    report.sparseSessions.forEach((entry, idx) => {
      const name = entry.respondentName?.trim() || 'Narasumber anonim';
      const statusLabel = formatSessionStatusLabel(entry.sessionStatus);
      const modeLabel = entry.selfieMode ? SELFIE_MODE_LABELS[entry.selfieMode] : 'Tidak diketahui';
      lines.push(
        `${idx + 1}. ${name} (${entry.interviewSlug}) | Status: ${statusLabel} | Konfigurasi Selfie: ${modeLabel} | Alasan: ${entry.reasonLabel} | Mulai: ${formatIsoDate(entry.startedAt)} | ID: ${entry.sessionId}`,
      );
    });
  }

  if (report.downloadedFiles.length > 0) {
    lines.push('', 'DAFTAR FOTO SELFIE TERUNDUH');
    report.downloadedFiles.forEach((file, idx) => {
      const name = file.respondentName?.trim() || 'Narasumber anonim';
      lines.push(
        `${idx + 1}. ${file.archiveFile} | ${name} | Ukuran: ${formatBytes(file.sizeBytes)} | Diambil: ${formatIsoDate(file.capturedAt)} | ID: ${file.sessionId}`,
      );
    });
  }

  return `${lines.join('\n')}\n`;
}
