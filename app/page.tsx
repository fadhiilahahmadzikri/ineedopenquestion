import type { Metadata } from 'next';
import { APP_PUBLIC_INFO } from '@/shared/config';

export const metadata: Metadata = {
  title: `${APP_PUBLIC_INFO.APP_NAME} — Voice Interview & Structured Archive Platform`,
  description:
    'open-question enables structured voice interviews via consent-gated links, automated transcripts, Excel/JSON/ZIP exports, and optional Google Drive backup (drive.file).',
  robots: { index: true, follow: true },
};

export { HomePage as default } from '@/pages/home';
