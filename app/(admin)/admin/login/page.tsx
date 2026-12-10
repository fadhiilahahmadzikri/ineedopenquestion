import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Masuk Dashboard',
  robots: { index: false, follow: false },
};

export { AdminLoginPage as default } from '@/pages/admin-login';
