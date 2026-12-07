import type { Metadata } from 'next';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export { AdminLayout as default } from '@/app/layouts/AdminLayout';
