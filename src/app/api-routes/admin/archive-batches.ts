import 'server-only';
import { after, NextResponse, type NextRequest } from 'next/server';
import { TENANT_PERMISSIONS } from '@/entities/workspace';
import {
  executePreparedArchiveBatch,
  prepareArchiveBatchRunUseCase,
  purgeAlreadyArchivedStorageUseCase,
  purgeArchiveMediaSchema,
  purgeBackedUpSessionsSchema,
  purgeBackedUpSessionsUseCase,
  purgeProviderMediaCategoryUseCase,
  resolveDestinationsOwnerTenantId,
  runArchiveBatchSchema,
  runAudioArchiveBatchUseCase,
} from '@/features/archive-audio/server';
import { serverLogger } from '@/shared/lib/logger';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireTenantPermissionRoute,
} from '../_lib/handler';

export async function adminArchiveRunBatchHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.RESPONSES_MANAGE, {
    checkOrigin: true,
  });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, runArchiveBatchSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  let targetTenantId = admin.value.tenantId;
  if (admin.value.isMasterAdmin) {
    const ownerRes = await resolveDestinationsOwnerTenantId(parsed.value.destinationIds);
    if (!ownerRes.ok) return problemResponse(ownerRes.error, requestId);
    targetTenantId = ownerRes.value;
  }

  if (parsed.value.async) {
    const prep = await prepareArchiveBatchRunUseCase(
      targetTenantId,
      admin.value.userId,
      parsed.value,
    );
    if (!prep.ok) return problemResponse(prep.error, requestId);

    const { batch, initialRunResult, prepared } = prep.value;
    if (!prepared || !batch) {
      return NextResponse.json({
        queued: false,
        batch: null,
        runResult: initialRunResult,
      });
    }

    after(async () => {
      try {
        await executePreparedArchiveBatch(prepared);
      } catch (error) {
        serverLogger.error('Unhandled error during background archive batch execution', {
          batchId: batch.id,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    });

    return NextResponse.json(
      {
        queued: true,
        batch,
        runResult: initialRunResult,
      },
      { status: 202 },
    );
  }

  const res = await runAudioArchiveBatchUseCase(
    targetTenantId,
    admin.value.userId,
    parsed.value,
  );
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminArchivePurgeHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.RESPONSES_MANAGE, {
    checkOrigin: true,
  });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const rawBody = await request.text();
  if (rawBody.trim().length > 0) {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBody);
    } catch {
      return problemResponse(
        appError(ERROR_CODES.VALIDATION_ERROR, 'Format payload purge tidak valid.', 400),
        requestId,
      );
    }
    const parsed = purgeArchiveMediaSchema.safeParse(parsedJson);
    if (!parsed.success) {
      return problemResponse(
        appError(
          ERROR_CODES.VALIDATION_ERROR,
          parsed.error.issues[0]?.message ?? 'Parameter purge tidak valid.',
          400,
        ),
        requestId,
      );
    }
    const res = await purgeProviderMediaCategoryUseCase(parsed.data, undefined, tenantScope);
    if (!res.ok) return problemResponse(res.error, requestId);
    return NextResponse.json(res.value);
  }

  const res = await purgeAlreadyArchivedStorageUseCase(undefined, tenantScope);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminArchivePurgeSessionsHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireTenantPermissionRoute(request, TENANT_PERMISSIONS.RESPONSES_MANAGE, {
    checkOrigin: true,
  });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, purgeBackedUpSessionsSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const tenantScope = admin.value.isMasterAdmin ? undefined : admin.value.tenantId;
  const res = await purgeBackedUpSessionsUseCase(parsed.value, undefined, tenantScope);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}
