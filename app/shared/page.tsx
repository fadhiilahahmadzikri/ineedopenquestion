import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Undangan Wawancara',
  robots: { index: false, follow: false },
};

export { SharedInterviewsPage as default } from '@/pages/invitations/received';
