import type { Metadata } from 'next';

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

export const dynamic = 'force-dynamic';
export { VoiceLabPage as default } from '@/pages/voice-lab';
