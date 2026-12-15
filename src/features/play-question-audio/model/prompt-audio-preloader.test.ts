import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makePostMediaAudioId, type InterviewDefinition } from '@/entities/interview';
import {
  clearPreloadedQuestionAudio,
  invalidatePreloadedAudioUrl,
  prewarmQuestionAudioUrls,
  resolveCachedAudioPlaybackSrc,
  resolveUpcomingPromptAudioUrls,
} from './prompt-audio-preloader';

const TEST_DEFINITION: InterviewDefinition = {
  schemaVersion: 1,
  slug: 'preload-test',
  title: 'Preload Uji',
  locale: 'id-ID',
  settings: {
    review: { perAnswerConfirm: true, finalReview: true },
    maxAnswerSeconds: 90,
    retentionDays: 30,
    consent: { version: 'v1', title: 'Consent', body: 'Setuju.' },
  },
  start: 'q1',
  questions: [
    {
      id: 'q1',
      type: 'open',
      prompt: 'Pertanyaan 1',
      promptAudioUrl: 'https://cdn.example.com/q1.mp3',
      promptMedia: {
        url: 'https://cdn.example.com/v1.mp4',
        postMediaAudioUrl: 'https://cdn.example.com/q1-post.mp3',
      },
      next: 'q2',
    },
    {
      id: 'q2',
      type: 'binary',
      prompt: 'Pertanyaan 2',
      promptAudioUrl: 'https://cdn.example.com/q2.mp3',
      positive: { label: 'Ya', next: 'q3a' },
      negative: { label: 'Tidak', next: 'q3b' },
    },
    { id: 'q3a', type: 'open', prompt: 'Pertanyaan 3A', promptAudioUrl: 'https://cdn.example.com/q3a.mp3', next: 'end' },
    { id: 'q3b', type: 'open', prompt: 'Pertanyaan 3B', promptAudioUrl: 'https://cdn.example.com/q3b.mp3', next: 'end' },
    { id: 'end', type: 'end', title: 'Selesai', message: 'Terima kasih.' },
  ],
};

describe('prompt-audio-preloader', () => {
  beforeEach(() => {
    clearPreloadedQuestionAudio();
  });

  afterEach(() => {
    clearPreloadedQuestionAudio();
    vi.restoreAllMocks();
  });

  it('orders Beat-3 post-media audio and up to 3 upcoming branch question URLs without duplicates', () => {
    const map: Record<string, string> = {
      q1: '/api/media/question-audio?slug=preload-test&questionId=q1',
      [makePostMediaAudioId('q1')]: '/api/media/question-audio?slug=preload-test&questionId=q1__post_media',
      q2: '/api/media/question-audio?slug=preload-test&questionId=q2',
      q3a: '/api/media/question-audio?slug=preload-test&questionId=q3a',
      q3b: '/api/media/question-audio?slug=preload-test&questionId=q3b',
    };

    expect(
      resolveUpcomingPromptAudioUrls({
        definition: TEST_DEFINITION,
        questionAudioMap: map,
        currentQuestionId: 'q1',
      }),
    ).toEqual([
      '/api/media/question-audio?slug=preload-test&questionId=q1__post_media',
      '/api/media/question-audio?slug=preload-test&questionId=q2',
      '/api/media/question-audio?slug=preload-test&questionId=q3a',
      '/api/media/question-audio?slug=preload-test&questionId=q3b',
    ]);
  });

  it('prewarms blobs into object URLs with concurrency limits and supports cache invalidation', async () => {
    let counter = 0;
    const createObjectUrlSpy = vi
      .spyOn(URL, 'createObjectURL')
      .mockImplementation(() => `blob:test-${++counter}`);
    const revokeObjectUrlSpy = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});

    let active = 0;
    let maxActive = 0;
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      active += 1;
      maxActive = Math.max(maxActive, active);
      await Promise.resolve();
      active -= 1;
      return {
        ok: true,
        headers: new Headers({ 'Content-Type': 'audio/mpeg' }),
        blob: async () => new Blob([String(input)], { type: 'audio/mpeg' }),
      } as unknown as Response;
    });

    prewarmQuestionAudioUrls([
      '/api/media/question-audio?slug=s&questionId=q2',
      '/api/media/question-audio?slug=s&questionId=q3a',
      '/api/media/question-audio?slug=s&questionId=q3b',
    ]);

    await vi.waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledTimes(3);
      expect(createObjectUrlSpy).toHaveBeenCalledTimes(3);
    });

    expect(maxActive).toBeLessThanOrEqual(2);
    const cachedSrc = resolveCachedAudioPlaybackSrc('/api/media/question-audio?slug=s&questionId=q2');
    expect(cachedSrc).toBe('blob:test-1');

    invalidatePreloadedAudioUrl('/api/media/question-audio?slug=s&questionId=q2');
    expect(revokeObjectUrlSpy).toHaveBeenCalledWith('blob:test-1');
    expect(resolveCachedAudioPlaybackSrc('/api/media/question-audio?slug=s&questionId=q2')).toBe(
      '/api/media/question-audio?slug=s&questionId=q2',
    );
  });
});
