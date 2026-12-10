import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pengaturan',
};

export { AdminSettingsPage as default } from '@/pages/admin-settings';
