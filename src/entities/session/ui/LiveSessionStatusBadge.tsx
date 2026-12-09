'use client';

import { formatSessionStatusLabel } from '@/shared/i18n';
import { Badge } from '@/shared/ui/badge';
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

  const variant =
    status === 'completed'
      ? 'squircleEmerald'
      : isLiveActive
        ? 'squircleAmber'
        : status === 'abandoned' || status === 'blocked'
          ? 'squircleDestructive'
          : status === 'in_progress'
            ? 'squircleSky'
            : 'squircleNeutral';

  return (
    <Badge variant={variant} className={className}>
      {formatSessionStatusLabel(status, { isLiveActive })}
    </Badge>
  );
}
