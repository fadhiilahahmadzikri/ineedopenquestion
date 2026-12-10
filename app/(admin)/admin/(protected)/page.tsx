import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Dashboard Wawancara',
};

export { AdminInterviewsPage as default } from '@/pages/admin-interviews';
