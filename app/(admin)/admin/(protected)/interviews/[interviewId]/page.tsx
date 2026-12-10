import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Detail Wawancara',
};

export { AdminInterviewDetailPage as default } from '@/pages/admin-interview-detail';
