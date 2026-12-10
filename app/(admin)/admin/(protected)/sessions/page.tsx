import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Jawaban Masuk',
};

export { AdminSessionsPage as default } from '@/pages/admin-sessions';
