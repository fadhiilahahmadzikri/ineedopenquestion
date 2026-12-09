import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import {
  getAdminStorageConfigUseCase,
  updateAdminStorageConfigUseCase,
  updateStorageConfigSchema,
} from '@/features/archive-audio/server';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireMasterAdminRoute,
} from '../_lib/handler';

export async function adminStorageConfigGetHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const res = await getAdminStorageConfigUseCase();
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}

export async function adminStorageConfigPatchHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, updateStorageConfigSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await updateAdminStorageConfigUseCase(admin.value.userId, parsed.value);
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}
