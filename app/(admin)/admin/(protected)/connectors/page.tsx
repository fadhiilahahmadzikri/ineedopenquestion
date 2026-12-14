import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Konektor',
};

export { AdminConnectorsPage as default } from '@/pages/admin-connectors';
