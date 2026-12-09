import { adminUpdateStorageObjectHandler } from '@/app/api-routes/admin/storage-objects';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const PATCH = adminUpdateStorageObjectHandler;
