import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import { QUESTION_AUDIO_CAPTURE_CONFIG } from '@/shared/config';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { err, ok } from '@/shared/lib/result';

vi.mock('server-only', () => ({}));

const requireTenantPermissionRouteMock = vi.fn();
const preprocessQuestionAudioUseCaseMock = vi.fn();

vi.mock('../_lib/handler', () => ({
  getRequestId: () => 'req_prep_1',
  problemResponse: (error: { code: string; message: string; status: number }) =>
    new Response(JSON.stringify({ code: error.code, message: error.message }), {
      status: error.status,
      headers: { 'Content-Type': 'application/json' },
    }),
  requireTenantPermissionRoute: (...args: unknown[]) =>
    requireTenantPermissionRouteMock(...args),
}));

vi.mock('@/features/play-question-audio/server', () => ({
  preprocessQuestionAudioUseCase: (...args: unknown[]) =>
    preprocessQuestionAudioUseCaseMock(...args),
}));

import { postAdminQuestionAudioPreprocessHandler } from './question-audio-preprocess';

function buildRequest(fields: {
  file?: File;
  questionId?: string;
  format?: string;
  disposition?: string;
  trimStartMs?: string;
  trimEndMs?: string;
}) {
  const formData = new FormData();
  if (fields.file) formData.set('file', fields.file);
  if (fields.questionId !== undefined) formData.set('questionId', fields.questionId);
  if (fields.format !== undefined) formData.set('format', fields.format);
  if (fields.disposition !== undefined) formData.set('disposition', fields.disposition);
  if (fields.trimStartMs !== undefined) formData.set('trimStartMs', fields.trimStartMs);
  if (fields.trimEndMs !== undefined) formData.set('trimEndMs', fields.trimEndMs);

  return new NextRequest('https://openquestion.my.id/api/admin/media/question-audio/preprocess', {
    method: 'POST',
    body: formData,
  });
}

describe('postAdminQuestionAudioPreprocessHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('requires INTERVIEWS_MANAGE permission with strict Origin validation', async () => {
    requireTenantPermissionRouteMock.mockResolvedValue(
      err(appError(ERROR_CODES.FORBIDDEN, 'Dilarang.', 403)),
    );

    const res = await postAdminQuestionAudioPreprocessHandler(buildRequest({ questionId: 'p1' }));
    expect(res.status).toBe(403);
    expect(requireTenantPermissionRouteMock).toHaveBeenCalledWith(
      expect.any(NextRequest),
      TENANT_PERMISSIONS.INTERVIEWS_MANAGE,
      { checkOrigin: true },
    );
  });

  it('rejects files larger than 10 MB before entering use case', async () => {
    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({ userId: 'u1', tenantId: 't1', isMasterAdmin: false }),
    );
    const huge = new File(
      [new Uint8Array(QUESTION_AUDIO_CAPTURE_CONFIG.MAX_RAW_UPLOAD_BYTES + 1)],
      'huge.wav',
      { type: 'audio/wav' },
    );

    const res = await postAdminQuestionAudioPreprocessHandler(
      buildRequest({ file: huge, questionId: 'p1', format: 'mp3' }),
    );

    expect(res.status).toBe(413);
    expect(preprocessQuestionAudioUseCaseMock).not.toHaveBeenCalled();
  });

  it('returns attachment download headers and binary payload on valid transcode', async () => {
    requireTenantPermissionRouteMock.mockResolvedValue(
      ok({ userId: 'u1', tenantId: 't1', isMasterAdmin: false }),
    );
    preprocessQuestionAudioUseCaseMock.mockResolvedValue(
      ok({
        bytes: new Uint8Array([0x49, 0x44, 0x33, 0x04]),
        format: 'mp3',
        mimeType: 'audio/mpeg',
        extension: 'mp3',
        durationMs: 1450,
        filename: 'p1-trimmed.mp3',
      }),
    );

    const sampleWav = new File(
      [new Uint8Array([0x52, 0x49, 0x46, 0x46, 0x24, 0, 0, 0, 0x57, 0x41, 0x56, 0x45])],
      'raw.wav',
      { type: 'audio/wav' },
    );
    const res = await postAdminQuestionAudioPreprocessHandler(
      buildRequest({
        file: sampleWav,
        questionId: 'p1',
        format: 'mp3',
        disposition: 'attachment',
        trimStartMs: '120',
        trimEndMs: '1570',
      }),
    );

    expect(res.status).toBe(200);
    expect(res.headers.get('Content-Type')).toBe('audio/mpeg');
    expect(res.headers.get('Content-Disposition')).toBe('attachment; filename="p1-trimmed.mp3"');
    expect(res.headers.get('X-Audio-Duration-Ms')).toBe('1450');
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(new Uint8Array([0x49, 0x44, 0x33, 0x04]));
  });
});
