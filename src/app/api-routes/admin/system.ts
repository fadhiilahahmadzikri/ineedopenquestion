import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import {
  getSystemMonitorOverviewUseCase,
  pingKeepaliveNowUseCase,
} from '@/features/system-monitor/server';
import { getRequestId, problemResponse, requireAdminRoute } from '../_lib/handler';

export async function adminSystemStatusHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const overview = await getSystemMonitorOverviewUseCase();
  return NextResponse.json(overview);
}

export async function adminSystemKeepalivePingHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const pinged = await pingKeepaliveNowUseCase();
  if (!pinged.ok) return problemResponse(pinged.error, requestId);

  return NextResponse.json(pinged.value);
}
