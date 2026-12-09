import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import {
  createAdminObjectUploadSchema,
  createAdminObjectUploadUseCase,
  listStorageDriverObjectsUseCase,
  purgeDriverObjectsSchema,
  purgeStorageDriverObjectsUseCase,
  storageMediaKindSchema,
  streamStorageDriverObjectUseCase,
  updateAdminObjectSchema,
  updateAdminObjectUseCase,
} from '@/features/manage-storage-objects/server';
import { storageProviderSchema } from '@/shared/api';
import { appError, ERROR_CODES } from '@/shared/lib/errors';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireMasterAdminRoute,
} from '../_lib/handler';

export async function adminListStorageObjectsHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsedProvider = storageProviderSchema.safeParse(
    request.nextUrl.searchParams.get('provider'),
  );
  if (!parsedProvider.success) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Parameter provider tidak valid.', 400),
      requestId,
    );
  }

  const res = await listStorageDriverObjectsUseCase(parsedProvider.data);
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}

export async function adminStreamStorageObjectHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsedProvider = storageProviderSchema.safeParse(
    request.nextUrl.searchParams.get('provider'),
  );
  const parsedKind = storageMediaKindSchema.safeParse(
    request.nextUrl.searchParams.get('kind'),
  );
  const key = request.nextUrl.searchParams.get('key') ?? '';
  if (!parsedProvider.success || !parsedKind.success || !key) {
    return problemResponse(
      appError(ERROR_CODES.VALIDATION_ERROR, 'Parameter provider, kind, dan key wajib valid.', 400),
      requestId,
    );
  }

  const download = request.nextUrl.searchParams.get('download') === '1';
  const res = await streamStorageDriverObjectUseCase({
    provider: parsedProvider.data,
    kind: parsedKind.data,
    key,
    rangeHeader: request.headers.get('range'),
    download,
  });
  if (!res.ok) return problemResponse(res.error, requestId);
  return res.value;
}

export async function adminCreateStorageObjectUploadHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, createAdminObjectUploadSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await createAdminObjectUploadUseCase(parsed.value);
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}

export async function adminUpdateStorageObjectHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, updateAdminObjectSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await updateAdminObjectUseCase(parsed.value);
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}

export async function adminPurgeStorageObjectsHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const parsed = await parseJsonBody(request, purgeDriverObjectsSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await purgeStorageDriverObjectsUseCase(parsed.value);
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}
