import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Undangan Terkirim',
};

export { AdminSentInvitationsPage as default } from '@/pages/invitations/sent';
