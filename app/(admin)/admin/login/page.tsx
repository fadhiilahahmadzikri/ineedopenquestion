import type { Metadata } from 'next';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export { AdminLoginPage as default } from '@/pages/admin-login';
