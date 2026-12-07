import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { recordDbBackupReportUseCase } from '@/features/system-monitor/server';
import { getRequestId, problemResponse } from '../_lib/handler';

export async function backupReportHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const rawBody = await request.text();

  const recorded = await recordDbBackupReportUseCase({
    timestampHeader: request.headers.get('x-timestamp'),
    signatureHeader: request.headers.get('x-signature'),
    rawBody,
  });

  if (!recorded.ok) {
    return problemResponse(recorded.error, requestId);
  }

  return NextResponse.json({ ok: true, runId: recorded.value.runId });
}
