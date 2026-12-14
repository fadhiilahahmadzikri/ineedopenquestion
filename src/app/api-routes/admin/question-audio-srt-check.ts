import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { INTERVIEW_FIELD_LIMITS, INTERVIEW_QID_REGEX } from '@/entities/interview';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import { checkQuestionAudioSrtFreshnessUseCase } from '@/features/play-question-audio/server';
import { BULK_SRT_CONFIG, HTTP_HEADERS, OPENING_GREETING_ID } from '@/shared/config';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireTenantPermissionRoute,
} from '../_lib/handler';

const srtCheckItemSchema = z.object({
  questionId: z.union([z.literal(OPENING_GREETING_ID), z.string().regex(INTERVIEW_QID_REGEX)]),
  promptAudioUrl: z.string().trim().min(1).max(INTERVIEW_FIELD_LIMITS.AUDIO_URL_MAX),
  hasSrt: z.boolean(),
  promptAudioSrtSourceUrl: z.string().trim().max(INTERVIEW_FIELD_LIMITS.AUDIO_URL_MAX).optional(),
  promptAudioSrtAudioSha256: z.string().trim().max(128).optional(),
  promptAudioSrtMeta: z
    .object({
      etag: z.string().max(256).nullable().optional(),
      lastModified: z.string().max(128).nullable().optional(),
      contentLength: z.number().int().nonnegative().nullable().optional(),
      checkedAt: z.string().max(64).optional(),
    })
    .optional(),
});

const checkSrtFreshnessRequestSchema = z.object({
  items: z.array(srtCheckItemSchema).min(1).max(BULK_SRT_CONFIG.SMART_CHECK_MAX_ITEMS),
});

export async function postAdminQuestionAudioSrtCheckHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.INTERVIEWS_MANAGE,
    { checkOrigin: true },
  );
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const bodyRes = await parseJsonBody(request, checkSrtFreshnessRequestSchema);
  if (!bodyRes.ok) return problemResponse(bodyRes.error, requestId);

  const results = await checkQuestionAudioSrtFreshnessUseCase(bodyRes.value.items);
  return NextResponse.json(
    { results },
    {
      status: 200,
      headers: { [HTTP_HEADERS.X_REQUEST_ID]: requestId },
    },
  );
}
