import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Wawancara Selesai',
  robots: { index: false, follow: false },
};

export { InterviewCompletePage as default } from '@/pages/interview-complete';
