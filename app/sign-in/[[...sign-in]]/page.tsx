import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Masuk',
  robots: { index: false, follow: false },
};

export { SignInPage as default } from '@/pages/auth-sign-in';
