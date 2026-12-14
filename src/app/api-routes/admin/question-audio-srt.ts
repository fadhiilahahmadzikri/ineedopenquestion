import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { INTERVIEW_FIELD_LIMITS, INTERVIEW_QID_REGEX } from '@/entities/interview';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import { generateQuestionAudioSrtUseCase } from '@/features/play-question-audio/server';
import { HTTP_HEADERS, OPENING_GREETING_ID } from '@/shared/config';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireTenantPermissionRoute,
} from '../_lib/handler';

const generateSrtRequestSchema = z.object({
  promptAudioUrl: z
    .string()
    .trim()
    .min(1, 'URL audio pertanyaan wajib diisi.')
    .max(INTERVIEW_FIELD_LIMITS.AUDIO_URL_MAX),
  locale: z.enum(['id-ID', 'en-US']).default('id-ID'),
  promptHint: z.string().trim().max(INTERVIEW_FIELD_LIMITS.OPENING_MESSAGE_MAX).optional(),
  interviewId: z.uuid().optional(),
  questionId: z.union([z.literal(OPENING_GREETING_ID), z.string().regex(INTERVIEW_QID_REGEX)]).optional(),
});

export async function postAdminQuestionAudioSrtHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.INTERVIEWS_MANAGE,
    { checkOrigin: true },
  );
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const bodyRes = await parseJsonBody(request, generateSrtRequestSchema);
  if (!bodyRes.ok) return problemResponse(bodyRes.error, requestId);

  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const res = await generateQuestionAudioSrtUseCase(bodyRes.value, tenantScope, {
    actorTenantId: admin.value.tenantId,
  });
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value, {
    status: 200,
    headers: { [HTTP_HEADERS.X_REQUEST_ID]: requestId },
  });
}
