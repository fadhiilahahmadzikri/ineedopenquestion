import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const runRetentionMock = vi.fn();
const retryTranscriptionsMock = vi.fn();
const pingKeepaliveMock = vi.fn();

vi.mock('@/features/export-responses/server', () => ({
  runRetentionCleanupUseCase: (...args: unknown[]) => runRetentionMock(...args),
}));

vi.mock('@/features/submit-answer/server', () => ({
  retryPendingOrFailedTranscriptionsUseCase: (...args: unknown[]) =>
    retryTranscriptionsMock(...args),
}));

vi.mock('@/shared/lib/db', () => ({
  executeKeepalivePing: (...args: unknown[]) => pingKeepaliveMock(...args),
}));

vi.mock('@/shared/lib/env-server', () => ({
  getServerEnv: () => ({ CRON_SECRET: 'cron-secret-123' }),
}));

import { retentionCronHandler } from './retention';

describe('retentionCronHandler', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    runRetentionMock.mockResolvedValue({ deletedSessions: 0, deletedOrphanObjects: 0 });
    retryTranscriptionsMock.mockResolvedValue({ retried: 0, succeeded: 0, failed: 0 });
    pingKeepaliveMock.mockResolvedValue(undefined);
  });

  it('rejects requests without matching Bearer CRON_SECRET', async () => {
    const req = new NextRequest('https://example.com/api/cron/retention', {
      headers: { Authorization: 'Bearer wrong' },
    });

    const res = await retentionCronHandler(req);
    expect(res.status).toBe(401);
    expect(runRetentionMock).not.toHaveBeenCalled();
    expect(pingKeepaliveMock).not.toHaveBeenCalled();
  });

  it('runs retention cleanup and records a keepalive heartbeat write when authorized', async () => {
    const req = new NextRequest('https://example.com/api/cron/retention', {
      headers: { Authorization: 'Bearer cron-secret-123' },
    });

    const res = await retentionCronHandler(req);
    expect(res.status).toBe(200);
    expect(runRetentionMock).toHaveBeenCalledTimes(1);
    expect(retryTranscriptionsMock).toHaveBeenCalledTimes(1);
    expect(pingKeepaliveMock).toHaveBeenCalledTimes(1);
    expect(await res.json()).toEqual({
      deletedSessions: 0,
      deletedOrphanObjects: 0,
      transcriptRetries: { retried: 0, succeeded: 0, failed: 0 },
      keepalivePinged: true,
    });
  });
});
