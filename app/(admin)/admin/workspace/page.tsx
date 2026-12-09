import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Workspace Organisasi',
  robots: { index: false, follow: false },
};

export { AdminWorkspacePage as default } from '@/pages/admin-workspace';
