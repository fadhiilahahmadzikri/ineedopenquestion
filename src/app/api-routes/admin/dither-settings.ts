import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { ditherConfigRecordSchema } from '@/entities/studio-appearance';
import {
  getDitherSettingsForAdminUseCase,
  updateDitherConfigUseCase,
} from '@/entities/studio-appearance/server';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireAdminRoute,
} from '../_lib/handler';

const updateDitherSettingsBodySchema = z.object({
  config: ditherConfigRecordSchema,
});

export async function adminDitherSettingsGetHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const res = await getDitherSettingsForAdminUseCase();
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}

export async function adminDitherSettingsPatchHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, updateDitherSettingsBodySchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await updateDitherConfigUseCase({
    actorClerkUserId: admin.value.userId,
    config: parsed.value.config,
  });
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}
