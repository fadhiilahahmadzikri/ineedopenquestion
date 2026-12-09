import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ERROR_CODES } from '@/shared/lib/errors';
import { streamAnswerAudioFromStorage } from './answer-audio-stream.server';

vi.mock('server-only', () => ({}));

const SESSION_ID = '11111111-1111-4111-8111-111111111111';
const ANSWER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

const mockFindAnswerAudioRecord = vi.fn();
const mockCreateSignedReadUrl = vi.fn();
const mockGetStorageDriverById = vi.fn();

vi.mock('./answer.repo.server', () => ({
  findAnswerAudioRecord: (...args: unknown[]) => mockFindAnswerAudioRecord(...args),
}));

vi.mock('@/shared/api/server', () => ({
  getStorageDriverById: (...args: unknown[]) => mockGetStorageDriverById(...args),
}));

describe('streamAnswerAudioFromStorage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFindAnswerAudioRecord.mockResolvedValue({
      id: ANSWER_ID,
      questionId: 'q1',
      audioPath: 'interview/session/q1.webm',
      audioStorageProvider: 'r2',
      audioMime: 'audio/webm;codecs=opus',
      audioSizeBytes: 1024,
    });
    mockCreateSignedReadUrl.mockResolvedValue({
      ok: true,
      value: 'https://storage.example.test/signed/q1.webm',
    });
    mockGetStorageDriverById.mockReturnValue({
      ok: true,
      value: {
        createSignedReadUrl: (...args: unknown[]) => mockCreateSignedReadUrl(...args),
      },
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('returns 404 when answer record or audioPath does not exist', async () => {
    mockFindAnswerAudioRecord.mockResolvedValue(null);

    const res = await streamAnswerAudioFromStorage({
      sessionId: SESSION_ID,
      answerId: ANSWER_ID,
      rangeHeader: null,
      download: false,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.status).toBe(404);
      expect(res.error.code).toBe(ERROR_CODES.AUDIO_NOT_FOUND);
    }
  });

  it('returns 502 when creating signed URL fails without inventing fallback', async () => {
    mockCreateSignedReadUrl.mockResolvedValue({
      ok: false,
      error: {
        code: ERROR_CODES.AUDIO_UNACCESSIBLE,
        message: 'storage denied',
        status: 502,
      },
    });

    const res = await streamAnswerAudioFromStorage({
      sessionId: SESSION_ID,
      answerId: ANSWER_ID,
      rangeHeader: null,
      download: false,
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.status).toBe(502);
      expect(res.error.code).toBe(ERROR_CODES.AUDIO_UNACCESSIBLE);
    }
  });

  it('forwards Range header and returns 206 Partial Content with private cache headers', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 206,
        headers: {
          'content-type': 'application/octet-stream',
          'content-range': 'bytes 0-3/100',
          'content-length': '4',
        },
      }),
    );
    vi.stubGlobal('fetch', fetchSpy);

    const res = await streamAnswerAudioFromStorage({
      sessionId: SESSION_ID,
      answerId: ANSWER_ID,
      rangeHeader: 'bytes=0-3',
      download: false,
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      'https://storage.example.test/signed/q1.webm',
      expect.objectContaining({
        headers: { range: 'bytes=0-3' },
      }),
    );
    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.status).toBe(206);
      expect(res.value.headers.get('Accept-Ranges')).toBe('bytes');
      expect(res.value.headers.get('Content-Range')).toBe('bytes 0-3/100');
      expect(res.value.headers.get('Content-Type')).toBe('audio/webm;codecs=opus');
      expect(res.value.headers.get('Cache-Control')).toBe('private, no-store');
      expect(res.value.headers.get('Content-Disposition')).toBeNull();
    }
  });

  it('sets Content-Disposition attachment header when download is true', async () => {
    const fetchSpy = vi.fn().mockResolvedValue(
      new Response(new Uint8Array([1, 2, 3, 4]), {
        status: 200,
        headers: {
          'content-type': 'audio/webm',
          'content-length': '4',
        },
      }),
    );
    vi.stubGlobal('fetch', fetchSpy);

    const res = await streamAnswerAudioFromStorage({
      sessionId: SESSION_ID,
      answerId: ANSWER_ID,
      rangeHeader: null,
      download: true,
    });

    expect(res.ok).toBe(true);
    if (res.ok) {
      expect(res.value.status).toBe(200);
      expect(res.value.headers.get('Content-Disposition')).toBe(
        'attachment; filename="jawaban-q1.webm"',
      );
    }
  });
});
