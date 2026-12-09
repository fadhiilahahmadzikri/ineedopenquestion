import {
  adminStorageConfigGetHandler,
  adminStorageConfigPatchHandler,
} from '@/app/api-routes/admin/storage-config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = adminStorageConfigGetHandler;
export const PATCH = adminStorageConfigPatchHandler;
