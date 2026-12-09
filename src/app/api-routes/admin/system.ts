import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  getSystemMonitorOverviewUseCase,
  pingKeepaliveNowUseCase,
  triggerDbBackupUseCase,
} from '@/features/system-monitor/server';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireMasterAdminRoute,
} from '../_lib/handler';

export async function adminSystemStatusHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const overview = await getSystemMonitorOverviewUseCase();
  return NextResponse.json(overview);
}

export async function adminSystemKeepalivePingHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const pinged = await pingKeepaliveNowUseCase();
  if (!pinged.ok) return problemResponse(pinged.error, requestId);

  return NextResponse.json(pinged.value);
}

const triggerBackupBodySchema = z.object({
  drill: z.boolean().optional(),
});

export async function adminSystemBackupTriggerHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const bodyRes = await parseJsonBody(request, triggerBackupBodySchema);
  if (!bodyRes.ok) return problemResponse(bodyRes.error, requestId);

  const triggered = await triggerDbBackupUseCase({ drill: bodyRes.value.drill });
  if (!triggered.ok) return problemResponse(triggered.error, requestId);

  return NextResponse.json(triggered.value);
}
