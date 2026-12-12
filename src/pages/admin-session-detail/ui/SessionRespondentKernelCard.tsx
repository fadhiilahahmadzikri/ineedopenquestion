'use client';

import { CalendarClockIcon } from 'lucide-react';
import { LiveSessionStatusBadge } from '@/entities/session';
import { useT } from '@/shared/i18n';
import { cn } from '@/shared/lib/utils';
import { Avatar, AvatarFallback, AvatarImage } from '@/shared/ui/avatar';
import { Badge } from '@/shared/ui/badge';
import { Card } from '@/shared/ui/card';
import { RetroGhostMiniAvatar } from '@/shared/ui/retro-ghost';
import { SkeuomorphicShelter } from '@/shared/ui/skeuomorphic-shelter';

interface SessionRespondentKernelCardProps {
  respondentName: string | null;
  respondentAge?: number | null;
  locale?: string;
  respondentAvatarUrl?: string | null;
  status: string;
  presenceKey?: string;
  startedDateLabel: string;
  startedTimeLabel: string;
}

/**
 * Sticky session identity kernel showing respondent avatar (Clerk/Google profile or
 * pixel ghost shelter fallback), respondent name without prefix labels, live status,
 * optional age badge, and session timestamp.
 */
export function SessionRespondentKernelCard({
  respondentName,
  respondentAge = null,
  locale = 'id-ID',
  respondentAvatarUrl,
  status,
  presenceKey,
  startedDateLabel,
  startedTimeLabel,
}: SessionRespondentKernelCardProps) {
  const t = useT(locale);
  const trimmedName = respondentName?.trim() ?? '';
  const hasKnownName = trimmedName.length > 0;
  const displayName = hasKnownName ? trimmedName : 'Narasumber anonim';
  const normalizedAvatarUrl = respondentAvatarUrl?.trim() || null;

  return (
    <Card variant="tray" size="sm" data-slot="session-respondent-kernel">
      <div className="rounded-xl bg-card p-3.5 ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)]">
        <div className="flex items-center gap-3">
          {normalizedAvatarUrl ? (
            <Avatar className="size-12 shrink-0 rounded-[14px] ring-1 ring-border/75 shadow-[var(--shadow-clerk-card)] after:rounded-[14px]">
              <AvatarImage
                src={normalizedAvatarUrl}
                alt={displayName}
                className="rounded-[14px] object-cover"
              />
              <AvatarFallback className="rounded-[14px] bg-transparent p-0">
                <SkeuomorphicShelter size="lg">
                  <RetroGhostMiniAvatar className="size-8" />
                </SkeuomorphicShelter>
              </AvatarFallback>
            </Avatar>
          ) : (
            <SkeuomorphicShelter size="lg">
              <RetroGhostMiniAvatar className="size-8" />
            </SkeuomorphicShelter>
          )}

          <p
            title={displayName}
            className={cn(
              'line-clamp-2 min-w-0 flex-1 text-sm leading-snug font-semibold break-words',
              hasKnownName ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            {displayName}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-1.5 border-t border-border/55 pt-2.5">
          <LiveSessionStatusBadge status={status} presenceKey={presenceKey} />
          {respondentAge !== null ? (
            <Badge variant="squircleNeutral" className="tabular-nums">
              {t.respondentAgeDisplay(respondentAge)}
            </Badge>
          ) : null}
          <Badge variant="squircleNeutral" className="tabular-nums">
            <CalendarClockIcon aria-hidden="true" />
            {startedDateLabel} · {startedTimeLabel}
          </Badge>
        </div>
      </div>
    </Card>
  );
}
