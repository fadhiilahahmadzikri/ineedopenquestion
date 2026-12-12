import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { mascotConfigRecordSchema } from '@/entities/studio-appearance';
import {
  getMascotSettingsForAdminUseCase,
  updateMascotConfigUseCase,
} from '@/entities/studio-appearance/server';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireAdminRoute,
} from '../_lib/handler';

const updateMascotSettingsBodySchema = z.object({
  config: mascotConfigRecordSchema,
});

export async function adminMascotSettingsGetHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const res = await getMascotSettingsForAdminUseCase();
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}

export async function adminMascotSettingsPatchHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, updateMascotSettingsBodySchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await updateMascotConfigUseCase({
    actorClerkUserId: admin.value.userId,
    config: parsed.value.config,
  });
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}
