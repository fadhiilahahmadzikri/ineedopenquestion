import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { getPublicInterviewsHandler } from './interviews';

const listPublicPublishedInterviewsMock = vi.fn<
  (opts?: unknown) => Promise<{ items: unknown[]; organizers: unknown[] }>
>(async () => ({
  items: [],
  organizers: [],
}));
const checkRateLimitMock = vi.fn(async () => ({ allowed: true, remaining: 89 }));

vi.mock('@/entities/interview/server', () => ({
  listPublicPublishedInterviews: (...args: unknown[]) => listPublicPublishedInterviewsMock(...args),
}));

vi.mock('@/shared/lib/rate-limit', () => ({
  rateLimiter: {
    check: () => checkRateLimitMock(),
  },
}));

describe('GET /api/public/interviews', () => {
  beforeEach(() => {
    listPublicPublishedInterviewsMock.mockClear();
    checkRateLimitMock.mockClear();
  });

  it('passes query and organizer parameters cleanly and sets cache headers', async () => {
    const req = new NextRequest(
      'https://openquestion.my.id/api/public/interviews?q=Amanah&organizer=Amanah%20Healthcare',
    );
    const res = await getPublicInterviewsHandler(req);

    expect(res.status).toBe(200);
    expect(listPublicPublishedInterviewsMock).toHaveBeenCalledWith({
      query: 'Amanah',
      organizer: 'Amanah Healthcare',
      limit: 48,
    });
    expect(res.headers.get('Cache-Control')).toContain('s-maxage=15');
  });

  it('returns 400 problem JSON on malformed limit query parameter', async () => {
    const req = new NextRequest('https://openquestion.my.id/api/public/interviews?limit=999');
    const res = await getPublicInterviewsHandler(req);

    expect(res.status).toBe(400);
    const body = (await res.json()) as { error?: { code?: string } };
    expect(body.error?.code).toBe('validation_error');
  });
});
