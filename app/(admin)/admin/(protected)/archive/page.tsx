import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Penyimpanan & Arsip',
};

export { AdminArchivePage as default } from '@/pages/admin-archive';
