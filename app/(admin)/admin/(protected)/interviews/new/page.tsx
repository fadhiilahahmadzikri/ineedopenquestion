import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Buat Wawancara Baru',
};

export { AdminInterviewNewPage as default } from '@/pages/admin-interview-new';
