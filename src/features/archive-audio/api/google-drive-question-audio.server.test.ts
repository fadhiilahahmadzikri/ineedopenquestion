import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const getInterviewByIdForAdminMock = vi.fn();
const listDecryptedGoogleDriveDestinationsMock = vi.fn();

vi.mock('@/entities/interview/server', () => ({
  getInterviewByIdForAdmin: (...args: unknown[]) => getInterviewByIdForAdminMock(...args),
}));

vi.mock('./destinations.server', () => ({
  listDecryptedGoogleDriveDestinations: (...args: unknown[]) =>
    listDecryptedGoogleDriveDestinationsMock(...args),
}));

import { prepareQuestionAudioGoogleDriveUploadUseCase } from './google-drive-question-audio.server';

const VALID_WAV_BYTES = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x41, 0x56, 0x45,
]);

describe('prepareQuestionAudioGoogleDriveUploadUseCase', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects spoofed files whose magic bytes are not a supported audio format', async () => {
    const htmlBytes = new TextEncoder().encode('<script>alert(1)</script>');
    const res = await prepareQuestionAudioGoogleDriveUploadUseCase({
      tenantId: 'org_1',
      questionId: 'p1',
      bytes: htmlBytes,
      declaredMimeType: 'audio/mpeg',
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.status).toBe(415);
      expect(res.error.code).toBe('bad_mime');
    }
  });

  it('blocks Master Admin from resolving another interview without record ownership match', async () => {
    getInterviewByIdForAdminMock.mockResolvedValue(null);

    const res = await prepareQuestionAudioGoogleDriveUploadUseCase({
      tenantId: 'org_master',
      isMasterAdmin: true,
      interviewId: '11111111-1111-4111-8111-111111111111',
      questionId: 'p1',
      bytes: VALID_WAV_BYTES,
      declaredMimeType: 'audio/wav',
    });

    expect(getInterviewByIdForAdminMock).toHaveBeenCalledWith(
      undefined,
      '11111111-1111-4111-8111-111111111111',
    );
    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.status).toBe(404);
      expect(res.error.code).toBe('interview_not_found');
    }
  });

  it('scopes Google Drive destination lookup to the resolved interview tenant', async () => {
    getInterviewByIdForAdminMock.mockResolvedValue({ id: 'iv_lex', tenantId: 'org_lex' });
    listDecryptedGoogleDriveDestinationsMock.mockResolvedValue([
      {
        id: 'dest_lex',
        name: 'Google Drive Lex',
        config: {
          platform: 'google_drive',
          refreshToken: 'rt_123',
          folderId: 'fld_lex',
          folderName: 'open-question-backup',
          accountEmail: 'lex@example.com',
        },
      },
    ]);

    const res = await prepareQuestionAudioGoogleDriveUploadUseCase({
      tenantId: 'org_master',
      isMasterAdmin: true,
      interviewId: '11111111-1111-4111-8111-111111111111',
      questionId: 'p 1 / keluhan',
      bytes: VALID_WAV_BYTES,
      declaredMimeType: 'audio/x-wav',
    });

    expect(listDecryptedGoogleDriveDestinationsMock).toHaveBeenCalledWith('org_lex', undefined);
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.resolvedMime).toBe('audio/wav');
      expect(res.value.safeFilename).toMatch(/^p-1-keluhan-\d+\.wav$/);
      expect(res.value.accountEmail).toBe('lex@example.com');
    }
  });

  it('returns explicit gdrive_not_connected details when no Drive destination exists', async () => {
    listDecryptedGoogleDriveDestinationsMock.mockResolvedValue([]);

    const res = await prepareQuestionAudioGoogleDriveUploadUseCase({
      tenantId: 'org_1',
      questionId: 'p1',
      bytes: VALID_WAV_BYTES,
      declaredMimeType: 'audio/wav',
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.status).toBe(400);
      expect(res.error.details).toEqual({ reason: 'gdrive_not_connected' });
    }
  });
});
