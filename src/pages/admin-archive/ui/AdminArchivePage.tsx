import { AdminArchiveConsole } from '@/features/archive-audio';
import { getArchiveOverviewUseCase } from '@/features/archive-audio/server';

export async function AdminArchivePage() {
  const overview = await getArchiveOverviewUseCase();
  return <AdminArchiveConsole initialOverview={overview} />;
}
