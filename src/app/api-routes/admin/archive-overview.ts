import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { getArchiveOverviewUseCase } from '@/features/archive-audio/server';
import { getRequestId, problemResponse, requireAdminRoute } from '../_lib/handler';

export async function adminArchiveOverviewHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const overview = await getArchiveOverviewUseCase();
  return NextResponse.json(overview);
}
