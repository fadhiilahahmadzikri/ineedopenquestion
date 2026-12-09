import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Wawancara Dibagikan',
  robots: { index: false, follow: false },
};

export { SharedInterviewsPage as default } from '@/pages/shared-interviews';
