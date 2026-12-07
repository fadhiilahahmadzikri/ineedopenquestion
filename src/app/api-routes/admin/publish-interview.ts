import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { publishInterviewUseCase } from '@/features/import-interview/server';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireAdminRoute,
} from '../_lib/handler';

const publishBodySchema = z.strictObject({
  definition: z.unknown(),
});

export async function adminPublishInterviewHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, publishBodySchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await publishInterviewUseCase(parsed.value.definition);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}
