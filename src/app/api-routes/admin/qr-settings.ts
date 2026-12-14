import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { qrConfigRecordSchema } from '@/entities/studio-appearance';
import {
  getQrSettingsForAdminUseCase,
  updateQrConfigUseCase,
} from '@/entities/studio-appearance/server';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireAdminRoute,
} from '../_lib/handler';

const updateQrSettingsBodySchema = z.object({
  config: qrConfigRecordSchema,
});

export async function adminQrSettingsGetHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const res = await getQrSettingsForAdminUseCase();
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}

export async function adminQrSettingsPatchHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, updateQrSettingsBodySchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await updateQrConfigUseCase({
    actorClerkUserId: admin.value.userId,
    config: parsed.value.config,
  });
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}
