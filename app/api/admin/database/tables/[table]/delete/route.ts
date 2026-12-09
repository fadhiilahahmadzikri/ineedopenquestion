import { adminBulkDeleteDatabaseRowsHandler } from '@/app/api-routes/admin/database';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = adminBulkDeleteDatabaseRowsHandler;
