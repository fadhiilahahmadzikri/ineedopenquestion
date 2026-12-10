import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Integrasi Webhook',
};

export { AdminWebhooksPage as default } from '@/pages/admin-webhooks';
