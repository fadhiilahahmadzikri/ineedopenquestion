import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import {
  createDestinationSchema,
  createDestinationUseCase,
  deleteDestinationUseCase,
  testDestinationConnectionUseCase,
  updateDestinationEnabledUseCase,
  updateDestinationSchema,
} from '@/features/archive-audio/server';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireAdminRoute,
} from '../_lib/handler';

const uuidParamSchema = z.uuid();

function parseIdParam(raw: string): string | null {
  const res = uuidParamSchema.safeParse(raw);
  return res.success ? res.data : null;
}

export async function adminArchiveCreateDestinationHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, createDestinationSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await createDestinationUseCase(admin.value.userId, parsed.value);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value, { status: 201 });
}

export async function adminArchiveUpdateDestinationHandler(
  request: NextRequest,
  context: { params: Promise<{ destinationId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { destinationId } = await context.params;
  const id = parseIdParam(destinationId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Invalid destination ID.', 400),
      requestId,
    );
  }

  const parsed = await parseJsonBody(request, updateDestinationSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await updateDestinationEnabledUseCase(id, parsed.value.isEnabled);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json(res.value);
}

export async function adminArchiveDeleteDestinationHandler(
  request: NextRequest,
  context: { params: Promise<{ destinationId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { destinationId } = await context.params;
  const id = parseIdParam(destinationId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Invalid destination ID.', 400),
      requestId,
    );
  }

  const res = await deleteDestinationUseCase(id);
  if (!res.ok) return problemResponse(res.error, requestId);

  return new NextResponse(null, { status: 204 });
}

export async function adminArchiveTestDestinationHandler(
  request: NextRequest,
  context: { params: Promise<{ destinationId: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { destinationId } = await context.params;
  const id = parseIdParam(destinationId);
  if (!id) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Invalid destination ID.', 400),
      requestId,
    );
  }

  const res = await testDestinationConnectionUseCase(id);
  if (!res.ok) return problemResponse(res.error, requestId);

  return NextResponse.json({ ok: true });
}
