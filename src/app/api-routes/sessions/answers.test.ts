import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ok } from '@/shared/lib/result';

vi.mock('server-only', () => ({}));

const afterCallbacks: Array<() => Promise<void> | void> = [];
const requireSessionMock = vi.fn();
const parseJsonBodyMock = vi.fn();
const commitAnswerUseCaseMock = vi.fn();
const transcribeSavedAnswerUseCaseMock = vi.fn();

vi.mock('next/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('next/server')>();
  return {
    ...actual,
    after: (cb: () => Promise<void> | void) => {
      afterCallbacks.push(cb);
    },
  };
});

vi.mock('@/features/submit-answer/server', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/submit-answer/server')>();
  return {
    ...actual,
    commitAnswerUseCase: (...args: unknown[]) => commitAnswerUseCaseMock(...args),
    transcribeSavedAnswerUseCase: (...args: unknown[]) =>
      transcribeSavedAnswerUseCaseMock(...args),
  };
});

vi.mock('../_lib/handler', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../_lib/handler')>();
  return {
    ...actual,
    requireRespondentSession: (...args: unknown[]) => requireSessionMock(...args),
    parseJsonBody: (...args: unknown[]) => parseJsonBodyMock(...args),
  };
});

import { commitAnswerHandler } from './answers';

const SESSION_ID = '11111111-1111-4111-8111-111111111111';
const ANSWER_ID = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';

describe('commitAnswerHandler background transcription scheduling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    afterCallbacks.length = 0;
    requireSessionMock.mockResolvedValue(ok({ id: SESSION_ID, status: 'in_progress' }));
    parseJsonBodyMock.mockResolvedValue(
      ok({
        answerId: ANSWER_ID,
        questionId: 'p1',
        inputMethod: 'voice',
        polarity: null,
        transcript: null,
        transcriptSource: 'none',
        transcriptConfidence: null,
        audio: {
          provider: 'r2',
          path: `interview/${SESSION_ID}/${ANSWER_ID}.webm`,
          mime: 'audio/webm',
          durationMs: 4200,
          sizeBytes: 12000,
        },
        capture: { strategy: 'audio_only', degradedReason: null },
      }),
    );
    transcribeSavedAnswerUseCaseMock.mockResolvedValue(ok({ status: 'done' }));
  });

  it('returns 202 and schedules background transcription via after() when transcript is pending', async () => {
    commitAnswerUseCaseMock.mockResolvedValue(
      ok({
        nextQuestionId: 'p2',
        complete: false,
        supersededQuestionIds: [],
        transcriptStatus: 'pending',
      }),
    );

    const req = new NextRequest(`https://example.com/api/sessions/${SESSION_ID}/answers`, {
      method: 'POST',
    });

    const res = await commitAnswerHandler(req, { params: Promise.resolve({ sessionId: SESSION_ID }) });
    expect(res.status).toBe(202);
    expect(await res.json()).toEqual({
      nextQuestionId: 'p2',
      complete: false,
      supersededQuestionIds: [],
      transcriptStatus: 'pending',
    });
    expect(afterCallbacks).toHaveLength(1);
    await afterCallbacks[0]?.();
    expect(transcribeSavedAnswerUseCaseMock).toHaveBeenCalledWith(SESSION_ID, ANSWER_ID);
  });

  it('returns 200 without scheduling background transcription when transcriptStatus is done', async () => {
    commitAnswerUseCaseMock.mockResolvedValue(
      ok({
        nextQuestionId: 'p2',
        complete: false,
        supersededQuestionIds: [],
        transcriptStatus: 'done',
      }),
    );

    const req = new NextRequest(`https://example.com/api/sessions/${SESSION_ID}/answers`, {
      method: 'POST',
    });

    const res = await commitAnswerHandler(req, { params: Promise.resolve({ sessionId: SESSION_ID }) });
    expect(res.status).toBe(200);
    expect(afterCallbacks).toHaveLength(0);
    expect(transcribeSavedAnswerUseCaseMock).not.toHaveBeenCalled();
  });
});
