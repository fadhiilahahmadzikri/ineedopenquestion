import { NextRequest } from 'next/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const runRetentionCleanupMock = vi.fn().mockResolvedValue({ expiredSessions: 0 });
const retryTranscriptionsMock = vi.fn().mockResolvedValue({ queued: 0 });
const processPendingOutboxMock = vi.fn().mockResolvedValue({
  claimed: 2,
  sent: 2,
  failed: 0,
  skipped: 0,
  deferredQuota: 0,
});
const keepalivePingMock = vi.fn().mockResolvedValue(undefined);

vi.mock('@/features/export-responses/server', () => ({
  runRetentionCleanupUseCase: () => runRetentionCleanupMock(),
}));

vi.mock('@/features/submit-answer/server', () => ({
  retryPendingOrFailedTranscriptionsUseCase: () => retryTranscriptionsMock(),
}));

vi.mock('@/features/share-interview/server', () => ({
  processPendingOutboxUseCase: (...args: unknown[]) => processPendingOutboxMock(...args),
}));

vi.mock('@/shared/lib/db', () => ({
  executeKeepalivePing: () => keepalivePingMock(),
}));

vi.mock('@/shared/lib/env-server', () => ({
  getServerEnv: () => ({ CRON_SECRET: 'super-secret-cron-token-1234' }),
}));

import { retentionCronHandler } from './retention';

describe('retentionCronHandler share outbox sweep & CRON_SECRET protection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects missing or invalid CRON_SECRET with 401', async () => {
    const req = new NextRequest('https://openquestion.my.id/api/cron/retention', {
      headers: { Authorization: 'Bearer wrong-secret' },
    });
    const res = await retentionCronHandler(req);

    expect(res.status).toBe(401);
    expect(processPendingOutboxMock).not.toHaveBeenCalled();
  });

  it('runs share outbox retry sweep alongside retention cleanup when CRON_SECRET is valid', async () => {
    const req = new NextRequest('https://openquestion.my.id/api/cron/retention', {
      headers: { Authorization: 'Bearer super-secret-cron-token-1234' },
    });
    const res = await retentionCronHandler(req);

    expect(res.status).toBe(200);
    expect(processPendingOutboxMock).toHaveBeenCalledWith({ limit: 10 });
    const body = (await res.json()) as { shareOutbox?: { sent?: number } };
    expect(body.shareOutbox?.sent).toBe(2);
  });
});
