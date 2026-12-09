import { beforeEach, describe, expect, it, vi } from 'vitest';
import { enqueueOutboxAnswer } from './outbox';

const { uploadSpy, commitSpy, memoryDb } = vi.hoisted(() => ({
  uploadSpy: vi.fn(),
  commitSpy: vi.fn(),
  memoryDb: new Map<string, unknown>(),
}));

vi.mock('idb-keyval', () => ({
  get: vi.fn(async (key: string) => memoryDb.get(key)),
  set: vi.fn(async (key: string, val: unknown) => {
    memoryDb.set(key, val);
  }),
}));

vi.mock('../api/upload.client', () => ({
  uploadAnswerAudio: (...args: unknown[]) => uploadSpy(...args),
}));

vi.mock('../api/commit.client', () => ({
  commitAnswerClient: (...args: unknown[]) => commitSpy(...args),
}));

describe('outbox durationMs preservation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    memoryDb.clear();
  });

  it('preserves audioDurationMs when audio upload happens later during background flush', async () => {
    uploadSpy.mockResolvedValue({
      provider: 'r2',
      path: 'i1/s1/a1.webm',
      mime: 'audio/webm;codecs=opus',
      sizeBytes: 12345,
    });
    commitSpy.mockResolvedValue({ ok: true });

    await enqueueOutboxAnswer({
      sessionId: 'session-1',
      payload: {
        answerId: 'answer-1',
        questionId: 'q1',
        inputMethod: 'voice',
        polarity: null,
        transcript: 'Nama saya Budi',
        transcriptSource: 'web_speech',
        transcriptConfidence: 0.9,
        audio: null,
        capture: { strategy: 'concurrent', degradedReason: null },
      },
      audioBlob: new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm;codecs=opus' }),
      audioMime: 'audio/webm;codecs=opus',
      audioDurationMs: 6420,
      audioUploaded: false,
    });

    await vi.waitFor(() => {
      expect(commitSpy).toHaveBeenCalledTimes(1);
    });

    expect(commitSpy).toHaveBeenCalledWith(
      'session-1',
      expect.objectContaining({
        audio: {
          provider: 'r2',
          path: 'i1/s1/a1.webm',
          mime: 'audio/webm;codecs=opus',
          durationMs: 6420,
          sizeBytes: 12345,
        },
      }),
    );
  });
});
