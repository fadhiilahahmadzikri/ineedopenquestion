import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Daftar',
  robots: { index: false, follow: false },
};

export { SignUpPage as default } from '@/pages/auth-sign-up';
