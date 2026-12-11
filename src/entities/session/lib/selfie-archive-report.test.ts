import { describe, expect, it } from 'vitest';
import type { ExportSessionRecord } from './export-types';
import {
  buildSelfieSparseReport,
  classifySparseSelfieReason,
  formatSelfieSparseReportText,
} from './selfie-archive-report';

function makeSession(overrides: Partial<ExportSessionRecord> & { sessionId: string }): ExportSessionRecord {
  return {
    interviewId: '22222222-2222-4222-8222-222222222222',
    interviewTitle: 'Survei Klinik',
    interviewSlug: 'survei-klinik',
    respondentName: 'Narasumber',
    status: 'completed',
    startedAt: '2026-12-07T08:00:00.000Z',
    completedAt: '2026-12-07T08:05:00.000Z',
    selfieMode: 'optional',
    answers: [],
    ...overrides,
  };
}

describe('selfie-archive-report', () => {
  it('classifies every sparse reason code accurately by storage, config, and session status', () => {
    expect(
      classifySparseSelfieReason({ status: 'completed', selfieMode: 'required' }, 'HTTP 404').code,
    ).toBe('missing_from_storage');
    expect(
      classifySparseSelfieReason({ status: 'completed', selfieMode: 'disabled' }).code,
    ).toBe('disabled_by_config');
    expect(
      classifySparseSelfieReason({ status: 'in_progress', selfieMode: 'optional' }).code,
    ).toBe('session_incomplete');
    expect(
      classifySparseSelfieReason({ status: 'completed', selfieMode: 'optional' }).code,
    ).toBe('skipped_optional');
    expect(
      classifySparseSelfieReason({ status: 'completed', selfieMode: 'required' }).code,
    ).toBe('not_captured');
  });

  it('builds structured sparse report JSON and readable Indonesian TXT output', () => {
    const sessions: ExportSessionRecord[] = [
      makeSession({
        sessionId: 'sess-1',
        respondentName: 'Budi',
        selfieFile: 'selfies/survei-klinik/sess-1.png',
        selfieUrl: '/api/admin/sessions/sess-1/selfie',
        selfieCapturedAt: '2026-12-07T08:04:00.000Z',
      }),
      makeSession({
        sessionId: 'sess-2',
        respondentName: 'Siti',
        selfieMode: 'optional',
      }),
      makeSession({
        sessionId: 'sess-3',
        respondentName: null,
        selfieMode: 'disabled',
      }),
    ];

    const downloadedBySessionId = new Map([
      ['sess-1', { archiveFile: 'selfies/survei-klinik/sess-1.png', sizeBytes: 2048 }],
    ]);
    const report = buildSelfieSparseReport({
      sessions,
      downloadedBySessionId,
      failedReasonBySessionId: new Map(),
      exportedAt: '2026-12-07T09:00:00.000Z',
    });

    expect(report.totalSessions).toBe(3);
    expect(report.downloadedCount).toBe(1);
    expect(report.sparseCount).toBe(2);
    expect(report.breakdownByReason.skipped_optional).toBe(1);
    expect(report.breakdownByReason.disabled_by_config).toBe(1);
    expect(report.sparseSessions.map((s) => s.sessionId)).toEqual(['sess-2', 'sess-3']);

    const txt = formatSelfieSparseReportText(report);
    expect(txt).toContain('LAPORAN EKSPOR FOTO SELFIE MASSAL');
    expect(txt).toContain('Total Sesi Diperiksa: 3');
    expect(txt).toContain('Foto Diunduh        : 1');
    expect(txt).toContain('Tanpa Foto (Sparse) : 2');
    expect(txt).toContain('Siti (survei-klinik)');
    expect(txt).toContain('Narasumber anonim (survei-klinik)');
    expect(txt).toContain('selfies/survei-klinik/sess-1.png');
  });
});
