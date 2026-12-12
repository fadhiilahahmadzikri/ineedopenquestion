import {
  adminDitherSettingsGetHandler,
  adminDitherSettingsPatchHandler,
} from '@/app/api-routes/admin/dither-settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = adminDitherSettingsGetHandler;
export const PATCH = adminDitherSettingsPatchHandler;
