import type { Metadata } from 'next';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export { RespondentLayout as default } from '@/app/layouts/RespondentLayout';
