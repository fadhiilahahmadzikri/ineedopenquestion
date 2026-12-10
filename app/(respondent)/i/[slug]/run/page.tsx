import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Sesi Wawancara',
  robots: { index: false, follow: false },
};

export { InterviewRunPage as default } from '@/pages/interview-run';
