import {
  adminGetDatabaseTableRowsHandler,
  adminInsertDatabaseRowHandler,
  adminUpdateDatabaseRowHandler,
} from '@/app/api-routes/admin/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = adminGetDatabaseTableRowsHandler;
export const POST = adminInsertDatabaseRowHandler;
export const PATCH = adminUpdateDatabaseRowHandler;
