import { adminPurgeStorageObjectsHandler } from '@/app/api-routes/admin/storage-objects';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = adminPurgeStorageObjectsHandler;
