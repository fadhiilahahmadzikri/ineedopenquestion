import { AdminWebhooksConsole } from '@/features/archive-audio';
import { getArchiveOverviewUseCase } from '@/features/archive-audio/server';

export async function AdminWebhooksPage() {
  const overview = await getArchiveOverviewUseCase();
  return <AdminWebhooksConsole initialOverview={overview} />;
}
