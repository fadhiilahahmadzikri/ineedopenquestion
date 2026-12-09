import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import { replaceInterviewDestinationsUseCase } from '@/features/archive-audio/server';
import { publishInterviewUseCase } from '@/features/import-interview/server';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireTenantPermissionRoute,
} from '../_lib/handler';

const publishBodySchema = z.strictObject({
  interviewId: z.uuid().optional(),
  definition: z.unknown(),
  destinationIds: z.array(z.uuid()).max(20).optional(),
});

export async function adminPublishInterviewHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(
    request,
    TENANT_PERMISSIONS.INTERVIEWS_MANAGE,
    { checkOrigin: true },
  );
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, publishBodySchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await publishInterviewUseCase(
    admin.value.tenantId,
    admin.value.userId,
    parsed.value.definition,
    parsed.value.interviewId,
    { allowCrossTenantUpdate: admin.value.isMasterAdmin },
  );
  if (!res.ok) return problemResponse(res.error, requestId);

  if (parsed.value.destinationIds !== undefined) {
    await replaceInterviewDestinationsUseCase(
      res.value.tenantId,
      res.value.interviewId,
      parsed.value.destinationIds,
    );
  }

  return NextResponse.json({ interviewId: res.value.interviewId, slug: res.value.slug });
}
