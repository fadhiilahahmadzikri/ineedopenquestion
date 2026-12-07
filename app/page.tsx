import type { Metadata } from 'next';
import { APP_PUBLIC_INFO, PAGE_ROUTES } from '@/shared/config';

export const metadata: Metadata = {
  title: {
    absolute: `${APP_PUBLIC_INFO.APP_NAME} · Voice Interview & Structured Archive App`,
  },
  description:
    'Audio-only structured voice interviews with participant consent, waveform review, Excel/JSON/ZIP exports, and optional Google Drive archive backup (drive.file).',
  alternates: { canonical: PAGE_ROUTES.HOME },
  robots: { index: true, follow: true },
};

export { HomePage as default } from '@/pages/home';
