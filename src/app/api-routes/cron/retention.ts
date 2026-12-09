import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { NextResponse, type NextRequest } from 'next/server';
import { runRetentionCleanupUseCase } from '@/features/export-responses/server';
import { processPendingOutboxUseCase } from '@/features/share-interview/server';
import { retryPendingOrFailedTranscriptionsUseCase } from '@/features/submit-answer/server';
import { HTTP_HEADERS, SHARE_LIMITS } from '@/shared/config';
import { executeKeepalivePing } from '@/shared/lib/db';
import { getServerEnv } from '@/shared/lib/env-server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import { getRequestId, problemResponse } from '../_lib/handler';

export async function retentionCronHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const authHeader = request.headers.get(HTTP_HEADERS.AUTHORIZATION) ?? '';
  const { CRON_SECRET } = getServerEnv();
  const expected = `Bearer ${CRON_SECRET}`;

  const a = Buffer.from(authHeader, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return problemResponse(
      appError(ERROR_CODES.UNAUTHORIZED, 'Invalid cron authorization.', 401),
      requestId,
    );
  }

  const summary = await runRetentionCleanupUseCase();
  const transcriptRetries = await retryPendingOrFailedTranscriptionsUseCase();
  const shareOutbox = await processPendingOutboxUseCase({
    limit: SHARE_LIMITS.OUTBOX_BATCH_SIZE,
  });
  await executeKeepalivePing();
  return NextResponse.json({ ...summary, transcriptRetries, shareOutbox, keepalivePinged: true });
}
