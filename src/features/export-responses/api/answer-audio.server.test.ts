import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok } from '@/shared/lib/result';
import { streamAdminAnswerAudioUseCase } from './answer-audio.server';

vi.mock('server-only', () => ({}));

const mockStreamAnswerAudioFromStorage = vi.fn();

vi.mock('@/entities/answer/server', () => ({
  streamAnswerAudioFromStorage: (...args: unknown[]) => mockStreamAnswerAudioFromStorage(...args),
}));

describe('streamAdminAnswerAudioUseCase', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('delegates audio streaming to the shared entity storage helper', async () => {
    const fakeResponse = new Response(new Uint8Array([1, 2]), { status: 200 });
    mockStreamAnswerAudioFromStorage.mockResolvedValue(ok(fakeResponse));

    const input = {
      sessionId: '11111111-1111-4111-8111-111111111111',
      answerId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      rangeHeader: 'bytes=0-1',
      download: true,
    };

    const res = await streamAdminAnswerAudioUseCase(input);
    expect(mockStreamAnswerAudioFromStorage).toHaveBeenCalledWith(input);
    expect(res.ok).toBe(true);
  });
});
