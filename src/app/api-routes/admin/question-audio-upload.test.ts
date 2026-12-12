import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { err, ok } from '@/shared/lib/result';

vi.mock('server-only', () => ({}));

const requireTenantPermissionRouteMock = vi.fn();
const prepareQuestionAudioGoogleDriveUploadUseCaseMock = vi.fn();
const executePreparedGoogleDriveAudioUploadMock = vi.fn();

vi.mock('../_lib/handler', () => ({
  getRequestId: () => 'req_upload_1',
  problemResponse: (error: { code: string; message: string; status: number; details?: unknown }) =>
    new Response(
      JSON.stringify({
        code: error.code,
        message: error.message,
        ...(error.details !== undefined ? { details: error.details } : {}),
      }),
      { status: error.status, headers: { 'Content-Type': 'application/json' } },
    ),
  requireTenantPermissionRoute: (...args: unknown[]) =>
    requireTenantPermissionRouteMock(...args),
}));

vi.mock('@/features/archive-audio/server', () => ({
  prepareQuestionAudioGoogleDriveUploadUseCase: (...args: unknown[]) =>
    prepareQuestionAudioGoogleDriveUploadUseCaseMock(...args),
  executePreparedGoogleDriveAudioUpload: (...args: unknown[]) =>
    executePreparedGoogleDriveAudioUploadMock(...args),
}));

import { QUESTION_AUDIO_CONFIG } from '@/shared/config';
import { postAdminQuestionAudioUploadGdriveHandler } from './question-audio-upload';

function buildUploadRequest(fields: {
  file?: File;
  questionId?: string;
  destinationId?: string;
  interviewId?: string;
}) {
  const formData = new FormData();
  if (fields.file) formData.set('file', fields.file);
  if (fields.questionId !== undefined) formData.set('questionId', fields.questionId);
  if (fields.destinationId !== undefined) formData.set('destinationId', fields.destinationId);
  if (fields.interviewId !== undefined) formData.set('interviewId', fields.interviewId);

  return new NextRequest('https://openquestion.my.id/api/admin/media/question-audio/upload-gdrive', {
    method: 'POST',
    body: formData,
  });
}

describe('postAdminQuestionAudioUploadGdriveHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires INTERVIEWS_MANAGE permission with strict Origin check', async () => {
    requireTenantPermissionRouteMock.mockResolvedValue(
      err(appError(ERROR_CODES.FORBIDDEN, 'Akses ditolak.', 403)),
    );

    const res = await postAdminQuestionAudioUploadGdriveHandler(
      buildUploadRequest({ questionId: 'p1' }),
    );

    expect(res.status).toBe(403);
    expect(requireTenantPermissionRouteMock).toHaveBeenCalledWith(
      expect.any(NextRequest),
      TENANT_PERMISSIONS.INTERVIEWS_MANAGE,
      { checkOrigin: true },
    );
  });

  it('rejects requests without an audio file with HTTP 400', async () => {
    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({ userId: 'usr_1', tenantId: 'org_1', isMasterAdmin: false }),
    );

    const res = await postAdminQuestionAudioUploadGdriveHandler(
      buildUploadRequest({ questionId: 'p1' }),
    );

    expect(res.status).toBe(400);
    const body = (await res.json()) as { message: string };
    expect(body.message).toMatch(/wajib dipilih/i);
  });

  it('rejects files exceeding 4 MB with HTTP 413 before preparing upload', async () => {
    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({ userId: 'usr_1', tenantId: 'org_1', isMasterAdmin: false }),
    );
    const hugeBytes = new Uint8Array(QUESTION_AUDIO_CONFIG.MAX_BYTES + 1);
    const file = new File([hugeBytes], 'too-big.mp3', { type: 'audio/mpeg' });

    const res = await postAdminQuestionAudioUploadGdriveHandler(
      buildUploadRequest({ file, questionId: 'p1' }),
    );

    expect(res.status).toBe(413);
    expect(prepareQuestionAudioGoogleDriveUploadUseCaseMock).not.toHaveBeenCalled();
  });

  it('propagates pre-stream errors such as gdrive_not_connected before streaming NDJSON', async () => {
    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({ userId: 'usr_1', tenantId: 'org_1', isMasterAdmin: false }),
    );
    prepareQuestionAudioGoogleDriveUploadUseCaseMock.mockResolvedValue(
      err(
        appError(ERROR_CODES.VALIDATION_ERROR, 'Google Drive belum terhubung.', 400, {
          reason: 'gdrive_not_connected',
        }),
      ),
    );

    const wav = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]);
    const file = new File([wav], 'p1.wav', { type: 'audio/wav' });
    const res = await postAdminQuestionAudioUploadGdriveHandler(
      buildUploadRequest({ file, questionId: 'p1' }),
    );

    expect(res.status).toBe(400);
    const body = (await res.json()) as { details?: { reason?: string } };
    expect(body.details?.reason).toBe('gdrive_not_connected');
  });

  it('streams NDJSON progress events followed by done payload when upload succeeds', async () => {
    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({ userId: 'usr_1', tenantId: 'org_1', isMasterAdmin: false }),
    );
    prepareQuestionAudioGoogleDriveUploadUseCaseMock.mockResolvedValue(
      ok({
        destination: { id: 'dest-1', name: 'Google Drive Wawancara' },
        refreshToken: 'ref-1',
        folderId: 'root-folder',
        folderName: 'open-question-backup',
        resolvedMime: 'audio/wav',
        safeFilename: 'p1-123.wav',
        bytes: new Uint8Array([0x52, 0x49, 0x46, 0x46]),
      }),
    );
    executePreparedGoogleDriveAudioUploadMock.mockImplementation(
      async (
        _prepared: unknown,
        onProgress?: (stage: string, message: string) => void,
      ) => {
        onProgress?.('ensuring_folder', "Menyiapkan folder 'wawancara' di Google Drive...");
        onProgress?.('creating_public_link', 'Membuka akses tautan publik...');
        return ok({
          fileId: 'drive-file-99',
          shareUrl: 'https://drive.google.com/file/d/drive-file-99/view',
          fileName: 'p1-123.wav',
          folderName: 'wawancara',
          destinationId: 'dest-1',
          destinationName: 'Google Drive Wawancara',
        });
      },
    );

    const wav = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]);
    const file = new File([wav], 'p1.wav', { type: 'audio/wav' });
    const interviewId = '11111111-1111-4111-8111-111111111111';

    const res = await postAdminQuestionAudioUploadGdriveHandler(
      buildUploadRequest({ file, questionId: 'p1', interviewId }),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('application/x-ndjson');
    const lines = (await res.text())
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line) as { type: string; stage?: string; data?: { shareUrl: string } });

    expect(lines).toEqual([
      {
        type: 'progress',
        stage: 'ensuring_folder',
        message: "Menyiapkan folder 'wawancara' di Google Drive...",
      },
      {
        type: 'progress',
        stage: 'creating_public_link',
        message: 'Membuka akses tautan publik...',
      },
      {
        type: 'done',
        data: {
          fileId: 'drive-file-99',
          shareUrl: 'https://drive.google.com/file/d/drive-file-99/view',
          fileName: 'p1-123.wav',
          folderName: 'wawancara',
          destinationId: 'dest-1',
          destinationName: 'Google Drive Wawancara',
        },
      },
    ]);
  });
});
