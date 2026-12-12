import {
  adminMascotSettingsGetHandler,
  adminMascotSettingsPatchHandler,
} from '@/app/api-routes/admin/mascot-settings';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = adminMascotSettingsGetHandler;
export const PATCH = adminMascotSettingsPatchHandler;
