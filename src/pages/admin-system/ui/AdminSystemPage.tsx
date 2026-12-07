import { SystemMonitorConsole } from '@/features/system-monitor';
import { getSystemMonitorOverviewUseCase } from '@/features/system-monitor/server';

export async function AdminSystemPage() {
  const overview = await getSystemMonitorOverviewUseCase();
  return <SystemMonitorConsole initialOverview={overview} />;
}
