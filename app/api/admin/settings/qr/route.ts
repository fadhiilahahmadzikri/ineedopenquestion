import {
  adminQrSettingsGetHandler,
  adminQrSettingsPatchHandler,
} from '@/app/api-routes/admin/qr-settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = adminQrSettingsGetHandler;
export const PATCH = adminQrSettingsPatchHandler;
