import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import {
  bulkDeleteDatabaseRowsUseCase,
  bulkDeleteDbRowsSchema,
  insertDatabaseRowUseCase,
  insertDbRowSchema,
  listAllowedDatabaseTablesUseCase,
  listDatabaseTableRowsUseCase,
  updateDatabaseRowUseCase,
  updateDbRowSchema,
} from '@/features/manage-database/server';
import {
  getRequestId,
  parseJsonBody,
  problemResponse,
  requireMasterAdminRoute,
} from '../_lib/handler';

export async function adminListDatabaseTablesHandler(request: NextRequest) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const res = await listAllowedDatabaseTablesUseCase();
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json({ tables: res.value });
}

export async function adminGetDatabaseTableRowsHandler(
  request: NextRequest,
  context: { params: Promise<{ table: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request);
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { table } = await context.params;
  const page = Number.parseInt(request.nextUrl.searchParams.get('page') ?? '1', 10) || 1;
  const pageSize = Number.parseInt(request.nextUrl.searchParams.get('pageSize') ?? '25', 10) || 25;
  const query = request.nextUrl.searchParams.get('q') ?? undefined;

  const res = await listDatabaseTableRowsUseCase({ table, page, pageSize, query });
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}

export async function adminInsertDatabaseRowHandler(
  request: NextRequest,
  context: { params: Promise<{ table: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { table } = await context.params;
  const parsed = await parseJsonBody(request, insertDbRowSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await insertDatabaseRowUseCase({ table, values: parsed.value.values });
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value, { status: 201 });
}

export async function adminUpdateDatabaseRowHandler(
  request: NextRequest,
  context: { params: Promise<{ table: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { table } = await context.params;
  const parsed = await parseJsonBody(request, updateDbRowSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await updateDatabaseRowUseCase({
    table,
    primaryKey: parsed.value.primaryKey,
    values: parsed.value.values,
  });
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}

export async function adminBulkDeleteDatabaseRowsHandler(
  request: NextRequest,
  context: { params: Promise<{ table: string }> },
) {
  const requestId = getRequestId(request);
  const admin = await requireMasterAdminRoute(request, { checkOrigin: true });
  if (!admin.ok) return problemResponse(admin.error, requestId);

  const { table } = await context.params;
  const parsed = await parseJsonBody(request, bulkDeleteDbRowsSchema);
  if (!parsed.ok) return problemResponse(parsed.error, requestId);

  const res = await bulkDeleteDatabaseRowsUseCase({
    table,
    primaryKeys: parsed.value.primaryKeys,
    deleteRelatedStorage: parsed.value.deleteRelatedStorage,
    adminUserId: admin.value.userId,
  });
  if (!res.ok) return problemResponse(res.error, requestId);
  return NextResponse.json(res.value);
}
