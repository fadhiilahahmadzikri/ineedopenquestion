import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Pemantauan Sistem',
};

export { AdminSystemPage as default } from '@/pages/admin-system';
