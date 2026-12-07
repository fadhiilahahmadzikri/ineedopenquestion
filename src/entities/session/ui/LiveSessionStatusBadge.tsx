'use client';

import { formatSessionStatusLabel } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import { useAdminLivePresence } from './AdminLivePresenceProvider';

interface LiveSessionStatusBadgeProps {
  status: string;
  presenceKey?: string;
  className?: string;
}

export function LiveSessionStatusBadge({
  status,
  presenceKey,
  className,
}: LiveSessionStatusBadgeProps) {
  const { liveKeys } = useAdminLivePresence();
  const isLiveActive =
    status === 'in_progress' && Boolean(presenceKey && liveKeys.has(presenceKey));

  const dotClass =
    status === 'completed'
      ? 'size-1.5 rounded-full bg-emerald-500'
      : isLiveActive
        ? 'size-1.5 animate-pulse rounded-full bg-amber-400'
        : 'size-1.5 rounded-full bg-muted-foreground/60';

  return (
    <span className={cn('inline-flex items-center gap-1.5 text-xs text-muted-foreground', className)}>
      <span className={dotClass} aria-hidden="true" />
      {formatSessionStatusLabel(status, { isLiveActive })}
    </span>
  );
}
