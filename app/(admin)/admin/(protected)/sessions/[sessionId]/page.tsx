import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Detail Jawaban Sesi',
};

export { AdminSessionDetailPage as default } from '@/pages/admin-session-detail';
