import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import {
  purgeAlreadyArchivedStorageUseCase,
  purgeBackedUpSessionsSchema,
  purgeBackedUpSessionsUseCase,
  runArchiveBatchSchema,
  runAudioArchiveBatchUseCase,
} from '@/features/archive-audio/server';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireAdminRoute,
} from '../_lib/handler';

export async function adminArchiveRunBatchHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, runArchiveBatchSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await runAudioArchiveBatchUseCase(admin.value.userId, parsed.value);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminArchivePurgeHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const res = await purgeAlreadyArchivedStorageUseCase();
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminArchivePurgeSessionsHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, purgeBackedUpSessionsSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await purgeBackedUpSessionsUseCase(parsed.value);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}
