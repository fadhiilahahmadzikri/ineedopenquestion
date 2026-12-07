'use client';

import { useAdminLivePresence } from '../ui/AdminLivePresenceProvider';

export function LiveInterviewBadge({ interviewId }: { interviewId: string }) {
  const { liveCountByInterviewId } = useAdminLivePresence();
  const count = liveCountByInterviewId[interviewId] ?? 0;
  if (count <= 0) return null;

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-600 dark:text-emerald-400">
      <span className="size-1.5 animate-pulse rounded-full bg-emerald-500" aria-hidden="true" />
      {count} sedang aktif
    </span>
  );
}
